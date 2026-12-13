#!/usr/bin/env python3
"""Live bridge between the private Facebook group collector and the approved connector.

The approved connector is the cookie-authenticated GraphQL client in
~/Development/fb-group-scraper/private-groups (curl_cffi, Chrome TLS). This bridge
adds no extraction logic of its own: it validates the session, reads one group
feed with cursor resume, and emits normalized posts as JSON on stdout.

Usage:
  connector_check.py --validate --account DIR
  connector_check.py --account DIR --group URL [--cursor C] [--limit N]
                     [--max-pages N] [--since ISO] [--proxy URL]

Only the account owner, the group id/name, post ids and post text are read.
Author ids, member lists and cookies are never written to stdout.
"""
import argparse
import datetime as dt
import json
import os
import sys
from pathlib import Path

DEFAULT_CLIENT_DIR = os.environ.get(
    "FBGS_PRIVATE_GROUPS_DIR",
    str(Path.home() / "Development/fb-group-scraper/private-groups"),
)
sys.path.insert(0, DEFAULT_CLIENT_DIR)

from group_meta import GroupClient, GroupError  # noqa: E402


def iso(value):
    if not isinstance(value, (int, float)):
        return None
    return dt.datetime.fromtimestamp(value, dt.timezone.utc).isoformat(
        timespec="seconds"
    ).replace("+00:00", "Z")


def emit(payload, code=0):
    print(json.dumps(payload, ensure_ascii=False))
    raise SystemExit(code)


def validate(account):
    cookies, meta = _load(account)
    client = GroupClient(account)
    names = {c.name for c in client.session.cookies.jar}
    if "c_user" not in names or "xs" not in names:
        return {"ok": False, "status": "needs_sign_in",
                "reason": "Session cookies c_user/xs are missing or were cleared."}
    url = "https://www.facebook.com/settings"
    response = client.session.get(url, headers=client.headers, timeout=45,
                                  allow_redirects=True)
    final = response.url or ""
    body = response.text or ""
    cleared = {c.name for c in client.session.cookies.jar}
    if "c_user" not in cleared or "next=https%3A%2F%2Fwww.facebook.com%2Fsettings" in final:
        return {"ok": False, "status": "needs_sign_in",
                "reason": "Facebook redirected the session to the login page."}
    if "name=\"pass\"" in body and "login_form" in body:
        return {"ok": False, "status": "needs_sign_in",
                "reason": "Facebook served the login form for this session."}
    return {
        "ok": True,
        "status": "ready",
        "reason": "Session accepted by Facebook.",
        "userId": next((c.value for c in client.session.cookies.jar
                        if c.name == "c_user"), None),
        "userAgent": (meta or {}).get("user_agent"),
    }


def _load(account):
    import json as _json
    folder = Path(account).expanduser()
    return (
        _json.loads((folder / "cookies.json").read_text()),
        _json.loads((folder / "meta.json").read_text()),
    )


def check_group(args):
    client = GroupClient(args.account)
    if args.proxy:
        client.session.proxies = {"http": args.proxy, "https": args.proxy}
    group = client.bootstrap(args.group, sort="CHRONOLOGICAL")
    cursor = args.cursor or None
    pages = 0
    posts = []
    seen = set()
    has_next = True
    since = None
    if args.since:
        try:
            since = dt.datetime.fromisoformat(args.since.replace("Z", "+00:00"))
        except ValueError:
            since = None
    while len(posts) < args.limit and pages < args.max_pages:
        page = client.feed(cursor, count=min(10, args.limit - len(posts)))
        pages += 1
        for post in page.posts:
            created = post.get("createdTimestamp")
            created_dt = (
                dt.datetime.fromtimestamp(created, dt.timezone.utc)
                if isinstance(created, (int, float)) else None
            )
            if since and created_dt and created_dt < since:
                continue
            if post["postID"] in seen:
                continue
            seen.add(post["postID"])
            posts.append({
                "postID": post["postID"],
                "text": post.get("text"),
                "createdAt": post.get("createdAt"),
                "createdTimestamp": created,
                "permalink": post.get("permalink"),
                "reactionCount": post.get("reactionCount"),
                "commentCount": post.get("commentCount"),
                "shareCount": post.get("shareCount"),
                "mediaCount": len(post.get("mediaUrls") or []),
            })
        has_next = bool(page.has_next and page.cursor)
        cursor = page.cursor
        if not has_next or len(posts) >= args.limit:
            break
    return {
        "ok": True,
        "group": group,
        "posts": posts,
        "cursor": cursor,
        "hasNext": has_next,
        "pages": pages,
        "checkedAt": dt.datetime.now(dt.timezone.utc).isoformat(
            timespec="seconds").replace("+00:00", "Z"),
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--account", required=True)
    parser.add_argument("--validate", action="store_true")
    parser.add_argument("--group")
    parser.add_argument("--cursor")
    parser.add_argument("--limit", type=int, default=30)
    parser.add_argument("--max-pages", type=int, default=8)
    parser.add_argument("--since")
    parser.add_argument("--proxy")
    args = parser.parse_args()
    try:
        if args.validate:
            emit(validate(args.account))
        if not args.group:
            emit({"ok": False, "error": "group_required",
                  "message": "Pass --group with a Facebook group URL."}, 2)
        emit(check_group(args))
    except GroupError as error:
        emit({"ok": False, "error": error.code, "message": str(error)}, 3)
    except FileNotFoundError as error:
        emit({"ok": False, "error": "account_missing", "message": str(error)}, 3)
    except Exception as error:  # noqa: BLE001 - surfaced to the collector
        emit({"ok": False, "error": "connector_error",
              "message": error.__class__.__name__ + ": " + str(error)[:240]}, 3)


if __name__ == "__main__":
    main()
