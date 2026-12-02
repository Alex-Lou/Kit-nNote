import fabArt from "../assets/cat/fab.svg?raw";
import pawArt from "../assets/cat/paw.svg?raw";
import sleepingCatArt from "../assets/cat/sleeping-cat.svg?raw";

// The cat illustrations, kept as plain SVG files in assets/cat/ (drawn for
// this app, in the spirit of MemoCat's companions). They are inlined so their
// colours follow the theme tokens and their parts can be animated
// (styles/cat.css). The markup is our own static files, never user content.

function Art({ svg, className = "", size }: { svg: string; className?: string; size?: number }) {
  return (
    <span
      className={`art ${className}`}
      style={size ? { width: size, height: size } : undefined}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

/** The empty-list mascot: a cat asleep on a sheet of paper. */
export function SleepingCat({ className = "" }: { className?: string }) {
  return <Art svg={sleepingCatArt} className={`sleeping-cat ${className}`} />;
}

/** The "+" button's face: a gradient cat head (the "+" is drawn in). */
export function CatFabArt() {
  return <Art svg={fabArt} className="cat-fab" />;
}

/** A paw print, in the current text colour. */
export function Paw({ size = 18, className = "" }: { size?: number; className?: string }) {
  return <Art svg={pawArt} size={size} className={className} />;
}
