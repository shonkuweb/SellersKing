"use client";

import { Fragment } from "react";
import { parseRichDescriptionBlocks } from "../../lib/rich-text.mjs";

function renderInlines(inlines) {
  return inlines.map((span, idx) => {
    let node = <Fragment key={idx}>{span.text}</Fragment>;
    if (span.bold) node = <strong key={`b-${idx}`}>{node}</strong>;
    if (span.italic) node = <em key={`i-${idx}`}>{node}</em>;
    if (span.underline) node = <u key={`u-${idx}`}>{node}</u>;
    if (span.highlight) {
      node = (
        <mark
          key={`m-${idx}`}
          style={{
            backgroundColor: "#FEF3C7",
            color: "#78350F",
            padding: "0 3px",
            borderRadius: "4px",
          }}
        >
          {node}
        </mark>
      );
    }
    return node;
  });
}

const HEADING_STYLES = {
  h1: { fontSize: "1.4rem", fontWeight: 800, color: "#0F172A", margin: "10px 0 6px", lineHeight: 1.25 },
  h2: { fontSize: "1.22rem", fontWeight: 800, color: "#0F172A", margin: "10px 0 6px", lineHeight: 1.3 },
  h3: { fontSize: "1.08rem", fontWeight: 700, color: "#1E293B", margin: "8px 0 4px", lineHeight: 1.35 },
  h4: { fontSize: "0.98rem", fontWeight: 700, color: "#1D4ED8", margin: "8px 0 4px", lineHeight: 1.4 },
  h5: { fontSize: "0.92rem", fontWeight: 700, color: "#334155", margin: "6px 0 3px", lineHeight: 1.4 },
  h6: { fontSize: "0.84rem", fontWeight: 700, color: "#475569", margin: "6px 0 3px", lineHeight: 1.4, textTransform: "uppercase", letterSpacing: "0.03em" },
};

export default function RichDescription({ content, emptyText = "Information has not been provided yet." }) {
  const blocks = parseRichDescriptionBlocks(content);
  if (!blocks.length) {
    return <p style={{ margin: 0, color: "#64748B" }}>{emptyText}</p>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px", color: "#334155", lineHeight: 1.65 }}>
      {blocks.map((block, idx) => {
        if (block.type === "hr") {
          return <hr key={idx} style={{ border: 0, borderTop: "1px solid #E2E8F0", margin: "6px 0" }} />;
        }
        if (block.type === "li") {
          return (
            <div key={idx} style={{ display: "flex", gap: "8px", paddingLeft: "6px", alignItems: "flex-start" }}>
              <span style={{ fontWeight: 700, color: "#2563EB", flexShrink: 0 }}>
                {block.ordered ? `${block.index || 1}.` : "•"}
              </span>
              <div>{renderInlines(block.inlines)}</div>
            </div>
          );
        }
        if (HEADING_STYLES[block.type]) {
          const Tag = block.type;
          return (
            <Tag key={idx} style={HEADING_STYLES[block.type]}>
              {renderInlines(block.inlines)}
            </Tag>
          );
        }
        return (
          <p key={idx} style={{ margin: "2px 0" }}>
            {renderInlines(block.inlines)}
          </p>
        );
      })}
    </div>
  );
}
