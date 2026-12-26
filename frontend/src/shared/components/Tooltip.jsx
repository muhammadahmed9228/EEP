import { useState } from "react";
import { createPortal } from "react-dom";

// Label for icon-only navigation, placed to the right of its anchor. Portalled so a
// scrolling sidebar cannot clip it. The anchor carries its own accessible name.
export default function Tooltip({ label, enabled = true, children }) {
  const [point, setPoint] = useState(null);
  const show = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    setPoint({ left: box.right + 8, top: box.top + box.height / 2 });
  };
  const hide = () => setPoint(null);
  return (
    <div onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide} onClick={hide}>
      {children}
      {enabled && point && createPortal(<span aria-hidden="true" className="ui-tooltip" style={point}>{label}</span>, document.body)}
    </div>
  );
}
