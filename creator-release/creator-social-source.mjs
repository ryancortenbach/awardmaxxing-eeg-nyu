import { normalizeCreatorAccount, normalizeCreatorPost } from './creator-portal.mjs';

const tiktokProfileLimit = 12;
const profiles = new Map([
  ['instagram', { actor: 'apify~instagram-profile-scraper', limit: 1, input: account => ({ usernames: [account.handle] }) }],
  ['tiktok', { actor: 'clockworks~tiktok-scraper', limit: tiktokProfileLimit, input: account => ({ profiles: [account.handle], resultsPerPage: tiktokProfileLimit, profileScrapeSections: ['videos'], shouldDownloadVideos: false }) }],
  ['facebook', { actor: 'apify~facebook-pages-scraper', limit: 1, input: account => ({ startUrls: [{ url: account.url }] }) }],
]);
const instagramReels = 'apify~instagram-reel-scraper';
const facebookPosts = { actor: 'apify~facebook-posts-scraper', limit: 50,
  input: account => ({ startUrls: [{ url: account.url }], resultsLimit: 50 }) };
const apifyOrigin = 'https://api.apify.com/v2/';
const terminalRunStates = new Set(['SUCCEEDED','FAILED','TIMED-OUT','ABORTED']);

export function creatorSocialSnapshot(account, profileRows, additionalPosts = []) {
  const { platform, handle } = account;
  const matchesHandle = value => normalizeCreatorAccount(platform, value)?.handle === handle;
  if (platform === 'instagram') {
    const profile = profileRows.find(row => matchesHandle(row?.username));
    const reels = additionalPosts.filter(row => matchesHandle(row?.ownerUsername));
    const posts = instagramVideoPosts(account, profile?.latestPosts ?? [], reels);
    if (!profile && !posts.length) throw new Error('Instagram profile and reels unavailable.');
    return {
      name: profile?.fullName ?? reels[0]?.ownerFullName ?? handle, avatar: profile?.profilePicUrlHD ?? profile?.profilePicUrl,
      followers: profile?.followersCount, following: profile?.followsCount, postCount: profile?.postsCount,
      posts,
    };
  }
  if (platform === 'tiktok') {
    const author = profileRows.find(row => matchesHandle(row?.authorMeta?.name))?.authorMeta;
    if (!author) throw new Error('TikTok profile unavailable.');
    return {
      name: author.nickName || author.name, avatar: author.avatar ?? author.originalAvatarUrl,
      followers: author.fans, following: author.following, postCount: author.video,
      posts: profileRows.filter(row => matchesHandle(row?.authorMeta?.name) && row.webVideoUrl).map(row => ({
        id: row.id, caption: row.text, url: row.webVideoUrl, publishedAt: row.createTimeISO,
        thumbnail: row.videoMeta?.coverUrl ?? row.videoMeta?.originalCoverUrl, views: row.playCount,
        likes:row.diggCount,comments:row.commentCount,shares:row.shareCount,durationSeconds:row.videoMeta?.duration,
      })),
    };
  }
  if (platform === 'facebook') {
    const profile = profileRows.find(row => [row?.pageUrl,row?.facebookUrl,row?.pageName,row?.facebookId,row?.pageId].some(matchesHandle));
    if (!profile) throw new Error('Facebook page unavailable.');
    return {
      name: profile.title ?? profile.pageName, avatar: profile.profilePictureUrl,
      followers: profile.followers, following: profile.followings,
      posts: additionalPosts.filter(row => row?.url && row?.postId &&
        [row.pageName,row.facebookUrl,row.inputUrl,row.user?.profileUrl].some(matchesHandle) && (
        /\/(?:videos|reels?)\//.test(row.url) || row.videoViewCount != null || row.videoPlayCount != null ||
        (Array.isArray(row.media) && row.media.some(item => item?.video || item?.__typename === 'Video'))
      )).map(row => ({
        id: row.postId, caption: row.text, url: row.url, publishedAt: row.time,
        thumbnail: row.media?.[0]?.thumbnail ?? row.media?.[0]?.photo_image?.uri,
        views: row.videoViewCount ?? row.videoPlayCount ?? row.views,likes:row.likes,comments:row.comments,shares:row.shares,
      })),
    };
  }
  throw new Error('Unsupported creator platform.');
}

function instagramVideoPosts(account, recent, reels) {
  const posts = new Map();
  const reelRows = new Set(reels);
  for (const row of [...recent, ...reels]) {
    if (!row || (row.type !== 'Video' && row.videoViewCount == null && row.videoPlayCount == null)) continue;
    if (row.ownerUsername && normalizeCreatorAccount('instagram',row.ownerUsername)?.handle !== account.handle) continue;
    const post = normalizeCreatorPost('instagram',row.url);
    if (!post) continue;
    const existing = posts.get(post.id);
    posts.set(post.id, {
      id: row.id ?? row.shortCode ?? post.id,
      url: reelRows.has(row) ? 'https://www.instagram.com/reel/'+post.id+'/' : post.url,
      caption: row.caption ?? existing?.caption,
      publishedAt: row.timestamp ?? existing?.publishedAt, thumbnail: row.displayUrl ?? existing?.thumbnail,
      views: row.videoViewCount ?? row.videoPlayCount ?? existing?.views,
      likes: row.likesCount ?? existing?.likes, comments: row.commentsCount ?? existing?.comments,
      shares: row.shareCount ?? row.sharesCount ?? row.reshareCount ?? existing?.shares,
      durationSeconds: row.videoDuration ?? existing?.durationSeconds,
    });
  }
  return [...posts.values()];
}

function apifyActorRows({token,maximumCharge,send=fetch}) {
  if (!token) return undefined;
  const headers={authorization:'Bearer '+token};
  const request = async (path,options) => {
    options.signal.throwIfAborted();
    const response=await send(apifyOrigin+path,{redirect:'error',...options});
    if (!response.ok) throw new Error('Social metrics provider unavailable.');
    return response.json();
  };
  return async (actor,limit,input,{onRequest,onResponse,onCharge,signal}={}) => {
    const chargeLimit = maximumCharge ?? (actor === 'clockworks~tiktok-scraper' ? 0.50 : 0.25);
    const runParams=new URLSearchParams({timeout:'90',maxItems:String(limit),maxTotalChargeUsd:String(chargeLimit),restartOnError:'false'});
    const datasetParams=new URLSearchParams({limit:String(limit),clean:'true'});
    signal?.throwIfAborted();
    const timeout = AbortSignal.timeout(98_000);
    const requestSignal=signal ? AbortSignal.any([signal,timeout]) : timeout;
    const start={method:'POST',signal:requestSignal,headers:{...headers,'content-type':'application/json'},body:JSON.stringify(input)};
    onRequest?.();
    let rows;
    if (onCharge) {
      const read={method:'GET',signal:requestSignal,headers};
      let {data:run}=await request('actors/'+actor+'/runs?'+runParams+'&waitForFinish=60',start);
      const id=run?.id;
      if (typeof id!=='string' || !/^[A-Za-z0-9]{1,64}$/.test(id)) throw new Error('Social metrics provider returned an invalid run.');
      const runPath='actor-runs/'+id;
      if (!terminalRunStates.has(run.status)) ({data:run}=await request(runPath+'?waitForFinish=30',read));
      if (run?.id!==id || !terminalRunStates.has(run.status)) throw new Error('Social metrics provider did not finish the run.');
      if (Number.isFinite(run.usageTotalUsd) && run.usageTotalUsd>=0) onCharge({id,usd:run.usageTotalUsd});
      if (run.status!=='SUCCEEDED') throw new Error('Social metrics provider could not complete the run.');
      rows=await request(runPath+'/dataset/items?'+datasetParams,read);
    } else {
      rows=await request('actors/'+actor+'/run-sync-get-dataset-items?'+runParams+'&'+datasetParams,start);
    }
    if (!Array.isArray(rows)) throw new Error('Social metrics provider returned invalid data.');
    onResponse?.({endpoint:actor,rows});
    return rows;
  };
}

export function apifyCreatorSnapshots(options = {}) {
  const run=apifyActorRows(options);
  const includeSharesCount = options.instagramShares === true;
  if (!run) return undefined;
  return async (account,requestOptions) => {
    const definition = profiles.get(account.platform);
    if (!definition) throw new Error('Unsupported creator platform.');
    let profile = [];
    try {
      profile = await run(definition.actor,definition.limit,definition.input(account),requestOptions);
    } catch (error) {
      if (account.platform !== 'instagram' || requestOptions?.signal?.aborted) throw error;
    }
    let posts = [];
    if (account.platform === 'facebook') {
      posts = await run(facebookPosts.actor,facebookPosts.limit,facebookPosts.input(account),requestOptions);
    }
    if (account.platform === 'instagram') {
      const matching = profile.find(row => normalizeCreatorAccount('instagram',row?.username)?.handle === account.handle);
      if (!matching || matching.postsCount > 0 || matching.latestPosts?.length) {
        try {
          posts = await run(instagramReels, 12, { username:[account.handle], resultsLimit:12, includeSharesCount }, requestOptions);
        } catch (error) {
          if (!matching || requestOptions?.signal?.aborted) throw error;
        }
      }
    }
    return creatorSocialSnapshot(account, profile, posts);
  };
}

export function apifyCreatorImports(options={}) {
  const run=apifyActorRows(options);
  const includeSharesCount = options.instagramShares === true;
  if (!run) return undefined;
  return async (account,targets,requestOptions) => {
    const urls=targets.map(target=>target.url), ids=new Set(targets.map(target=>target.id));
    if (!urls.length) return {posts:[]};
    const matches=value=>normalizeCreatorAccount(account.platform,value)?.handle===account.handle;
    let snapshot;
    if (account.platform==='instagram') {
      const reelUrls = urls.filter(url=>new URL(url).pathname.startsWith('/reel/'));
      const postUrls = urls.filter(url=>!reelUrls.includes(url));
      const posts = postUrls.length ? await run('apify~instagram-scraper', postUrls.length,
        { directUrls:postUrls, resultsType:'posts', resultsLimit:1 }, requestOptions) : [];
      const reels = reelUrls.length ? await run(instagramReels, reelUrls.length,
        { username:reelUrls, includeSharesCount }, requestOptions) : [];
      snapshot = { name:account.handle, posts:instagramVideoPosts(account,
        posts.filter(row=>matches(row?.ownerUsername)), reels.filter(row=>matches(row?.ownerUsername))) };
    } else if (account.platform==='tiktok') {
      const rows=await run('clockworks~tiktok-scraper',urls.length,{postURLs:urls,shouldDownloadVideos:false},requestOptions);
      if (!rows.some(row=>matches(row?.authorMeta?.name))) return {posts:[]};
      snapshot=creatorSocialSnapshot(account,rows);
    } else if (account.platform==='facebook') {
      const rows=await run('topapi~facebook-post-details-scraper',urls.length,{startUrls:urls.map(url=>({url})),maxItems:urls.length},
        requestOptions);
      snapshot={name:account.handle,posts:rows.filter(row=>
        (matches(row?.author?.url) || matches(row?.author?.id)) &&
        (row.type==='reel' || row.type==='video' || row.video_view_count!=null || row.play_count!=null))
        .map(row=>({id:row.post_id,caption:row.message,url:row.url,publishedAt:row.published_at,
          thumbnail:row.video_thumbnail,views:row.video_view_count??row.play_count,likes:row.reactions?.like,
          comments:row.comments_count,shares:row.reshare_count,
          durationSeconds:Number.isFinite(row.video_duration_ms)?row.video_duration_ms/1000:null}))};
    } else return {posts:[]};
    return {name:snapshot.name,posts:snapshot.posts.filter(post=>ids.has(normalizeCreatorPost(account.platform,post.url)?.id))};
  };
}
