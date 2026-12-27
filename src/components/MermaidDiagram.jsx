import { useEffect, useId, useRef, useState } from 'react';

const themeName = () => (document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'default');

/**
 * Turns the SVG text Mermaid produces into DOM nodes. Mermaid has already sanitised it (strict security level);
 * as a second layer, anything that could run code (script elements, on* attributes) is removed before it is used.
 * Returns null if the text holds no SVG image. It is read with the HTML parser (which does not run scripts), because
 * Mermaid's labels can contain HTML such as line breaks that a strict XML parser would refuse.
 */
function toSvgElement(svgText) {
  const doc = new DOMParser().parseFromString(svgText, 'text/html');
  const root = doc.body.querySelector('svg');
  if (!root) return null;
  root.querySelectorAll('script').forEach((el) => el.remove());
  [root, ...root.querySelectorAll('*')].forEach((el) => {
    [...el.attributes].forEach((attr) => {
      if (/^on/i.test(attr.name)) el.removeAttribute(attr.name);
    });
  });
  return document.importNode(root, true);
}

/**
 * Draws a Mermaid diagram from its text.
 *
 * Mermaid is large, so it is imported only when a diagram is on the page; pages without one never download it.
 * It runs at its strictest security level (labels are sanitised and clicks/scripts in a diagram are ignored).
 * The diagram is drawn again whenever the visitor switches between the light and dark theme. If drawing fails,
 * the diagram's source text is shown instead.
 */
export default function MermaidDiagram({ chart }) {
  const holder = useRef(null);
  const domId = `mermaid-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [theme, setTheme] = useState(themeName);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const watcher = new MutationObserver(() => setTheme(themeName()));
    watcher.observe(document.documentElement, { attributes: true, attributeFilter: ['data-bs-theme'] });
    return () => watcher.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { default: mermaid } = await import('mermaid');
        // Mermaid measures the text to size each box, so it needs the real font (named, not "inherit") and the
        // page's web fonts must already be loaded, or the boxes come out too small for their labels.
        await document.fonts.ready;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          suppressErrorRendering: true,
          theme,
          fontFamily: getComputedStyle(document.body).fontFamily,
          // Wider labels and tighter spacing keep these tall flowcharts from stretching down the page.
          flowchart: { wrappingWidth: 300, padding: 10, nodeSpacing: 36, rankSpacing: 36 },
        });
        const { svg } = await mermaid.render(`${domId}-${theme}`, chart);
        const drawing = toSvgElement(svg);
        if (!drawing) throw new Error('Mermaid returned something that is not an SVG image');
        if (cancelled || !holder.current) return;
        holder.current.replaceChildren(drawing);
        setFailed(false);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [chart, theme, domId]);

  if (failed) {
    return (
      <pre>
        <code>{chart}</code>
      </pre>
    );
  }
  return <div className="mermaid-diagram" ref={holder} />;
}
