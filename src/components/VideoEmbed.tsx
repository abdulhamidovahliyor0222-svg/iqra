/** Official @kiip7543 videos are embedded through youtube-nocookie — never re-hosted. */
export function VideoEmbed({ yt, title, apiId }: { yt: string; title: string; apiId?: string }) {
  return (
    <iframe
      id={apiId}
      className="block aspect-video w-full"
      src={`https://www.youtube-nocookie.com/embed/${yt}?rel=0&modestbranding=1&playsinline=1&enablejsapi=1`}
      title={title}
      allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
      referrerPolicy="strict-origin-when-cross-origin"
      loading="lazy"
    />
  )
}

/**
 * Playback rate through YouTube's own supported postMessage API. The app never
 * touches the player's internals; it asks the player to set its rate. If the
 * player has not answered, the learner still sees the chosen chip — nothing is
 * claimed about the video's actual speed beyond that.
 */
export function setPlaybackRate(frameId: string, rate: number): void {
  const frame = document.getElementById(frameId) as HTMLIFrameElement | null
  frame?.contentWindow?.postMessage(
    JSON.stringify({ event: 'command', func: 'setPlaybackRate', args: [rate] }),
    '*',
  )
}
