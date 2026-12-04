/**
 * "Back to the story" (brief 12 B1): the ONE back control, a menu button and
 * not a link. Used at the top of each left panel (School, Story Bank) and of
 * the write panel after "New entry". The gold pill, "‹" chevron and Cinzel
 * capitals are the drawer look (02f); the label is the Owner's words (02f).
 */

/** The Owner's words (brief 02f; TENTATIVE casing). The only copy of them. */
const LABEL = 'Back to the story';

export function BackToStory({ onClick }: { onClick(): void }) {
  return (
    <button type="button" className="back-to-story" onClick={onClick}>
      <span className="back-to-story__chevron" aria-hidden="true">
        ‹
      </span>
      {LABEL}
    </button>
  );
}
