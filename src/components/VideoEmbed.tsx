/** Official @kiip7543 videos are embedded through youtube-nocookie — never re-hosted. */
export function VideoEmbed({ yt, title }: { yt: string; title: string }) {
  return (
    <iframe
      className="block aspect-video w-full"
      src={`https://www.youtube-nocookie.com/embed/${yt}?rel=0&modestbranding=1&playsinline=1`}
      title={title}
      allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
      referrerPolicy="strict-origin-when-cross-origin"
      loading="lazy"
    />
  )
}
