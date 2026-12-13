const minute = 60_000;
const day = 24 * 60 * minute;

function captionWords(value) {
  return new Set(String(value ?? '').normalize('NFKD').toLowerCase().replace(/https?:\/\/\S+/g,' ')
    .split(/[^\p{L}\p{N}]+/u).filter(Boolean));
}

function matchScore(source, candidate) {
  const timing = Math.abs(source.posted-candidate.posted);
  const words = [...source.words].filter(word=>candidate.words.has(word)).length;
  const duration = source.duration>0 && candidate.duration>0 ? Math.abs(source.duration-candidate.duration) : Infinity;
  const sameLength = duration <= .100000001;
  const suggested = sameLength && timing <= 60 * minute && words >= 3;
  return (suggested ? 100_000 : 0)+(sameLength ? 10_000 : 0)+words*100-timing/minute-
    (Number.isFinite(duration) ? duration : 100);
}

function describe(copy, post) {
  return {posted:Date.parse(copy.publishedAt ?? post.publishedAt),duration:copy.durationSeconds,
    words:captionWords(copy.caption ?? post.caption)};
}

export function platformCopyCandidates(source, posts) {
  const reference = source.copies.map(copy=>describe(copy,source));
  const platforms = new Set(source.copies.map(copy=>copy.platform));
  return posts.flatMap(post=>{
    if (post.id===source.id || post.creatorId!==source.creatorId || post.status==='excluded' || post.copies.length!==1 ||
        platforms.has(post.copies[0].platform)) return [];
    const candidate = describe(post.copies[0],post);
    const sameDay = reference.filter(copy=>Math.abs(copy.posted-candidate.posted)<=day);
    return sameDay.length ? [{post,posted:candidate.posted,score:Math.max(...sameDay.map(copy=>matchScore(copy,candidate)))}] : [];
  }).sort((a,b)=>b.score-a.score || b.posted-a.posted || a.post.id.localeCompare(b.post.id)).map(({post})=>post);
}
