import fabArt from "../assets/cat/fab.svg?raw";
import pawArt from "../assets/cat/paw.svg?raw";
import sleepingNeo from "../assets/cat/sleeping-cat-neo.webp";
import sleepingPaper from "../assets/cat/sleeping-cat-paper.webp";
import { useAppTheme } from "../app/theme";

// The cat illustrations (drawn for this app, in the spirit of MemoCat's
// companions). Small ones are inlined SVG so their colours follow the theme
// tokens; the markup is our own static files, never user content. The big
// sleeping cat is a picture per theme (rendered from sleeping-cat.svg), so its
// animation only moves layers and never redraws its soft shadows (smooth on
// phones).

function Art({ svg, className = "", size }: { svg: string; className?: string; size?: number }) {
  return (
    <span
      className={`art ${className}`}
      style={size ? { width: size, height: size } : undefined}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

/** The empty-list mascot: a cat asleep on a sheet of paper, z's rising. */
export function SleepingCat({ className = "" }: { className?: string }) {
  const { theme } = useAppTheme();
  return (
    <span className={`sleeping-cat ${className}`} role="img" aria-label="Un chat endormi sur une feuille">
      <img src={theme === "scrapbook" ? sleepingPaper : sleepingNeo} alt="" width={840} height={588} draggable={false} />
      <span className="cat-z" aria-hidden="true">z</span>
      <span className="cat-z" aria-hidden="true">z</span>
      <span className="cat-z" aria-hidden="true">z</span>
    </span>
  );
}

/** The "+" button's face: a gradient cat head (the "+" is drawn in). */
export function CatFabArt() {
  return <Art svg={fabArt} className="cat-fab" />;
}

/** A paw print, in the current text colour. */
export function Paw({ size = 18, className = "" }: { size?: number; className?: string }) {
  return <Art svg={pawArt} size={size} className={className} />;
}
