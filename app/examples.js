// Small drawings for “Things you can say” in setup. These are fixed pictures
// that ship with Murmur. Nothing from the screen or an AI ends up here.
const box = (x, y, w, h, f = "#fff") =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${f}"/>`,
  paper = (f) => `<rect width="118" height="72" fill="${f}"/>`;
const examples = [
  [
    "“Turn on dark mode”",
    "Changes a setting without the hunt.",
    paper("#a1ace5") +
      '<path d="M59 0h59v72H59z" fill="#191639"/>' +
      box(22, 16, 37, 40) +
      '<path d="M59 16h33a4 4 0 0 1 4 4v32a4 4 0 0 1-4 4H59z" fill="#2e2c43"/>' +
      box(30, 25, 22, 4, "#c0c4d7") +
      box(30, 34, 16, 4, "#d9dce8") +
      box(66, 25, 22, 4, "#696685") +
      box(66, 34, 16, 4, "#504e67"),
  ],
  [
    "“Where do I turn on captions?”",
    "Points to it on your screen.",
    paper("#e2e5f5") +
      box(14, 12, 90, 48) +
      box(22, 22, 40, 4, "#c0c4d7") +
      box(22, 33, 52, 4, "#d9dce8") +
      box(22, 44, 34, 4, "#d9dce8") +
      '<rect x="80" y="28" width="16" height="10" rx="5" fill="#aaa8c4"/><rect x="74" y="22" width="28" height="22" rx="9" fill="none" stroke="#5a4fd6" stroke-width="3"/>',
  ],
  [
    "“Where did I go over budget?”",
    "Reads the sheet in front of you and explains it.",
    paper("#ecedf7") +
      [18, 20, 17, 22, 24, 46]
        .map(
          (h, i) =>
            `<rect x="${17 + i * 15}" y="${60 - h}" width="10" height="${h}" rx="3" fill="${i > 4 ? "#4e45bf" : "#b6bde1"}"/>`,
        )
        .join(""),
  ],
  [
    "“Put my screenshots in a folder”",
    "Tidies up, and checks before it moves anything.",
    paper("#574fb8") +
      [
        [16, 10],
        [24, 17],
        [32, 24],
      ]
        .map(
          ([x, y]) =>
            `<rect x="${x}" y="${y}" width="36" height="26" rx="3" fill="#b0baea" stroke="#fff" stroke-width="2"/>`,
        )
        .join("") +
      '<path d="M72 26a4 4 0 0 1 4-4h9l4 5h13a4 4 0 0 1 4 4v19a4 4 0 0 1-4 4H76a4 4 0 0 1-4-4z" fill="#cbd2f3"/>',
  ],
  [
    "“Fill in this form from the PDF”",
    "Copies details from one window to another.",
    paper("#e2e5f5") +
      box(12, 12, 38, 48) +
      box(18, 20, 20, 4, "#4e45bf") +
      box(18, 30, 26, 4, "#cacdde") +
      box(18, 40, 18, 4, "#cacdde") +
      box(62, 12, 44, 48) +
      [20, 33, 46]
        .map(
          (y, i) =>
            `<rect x="68" y="${y}" width="32" height="8" rx="3" fill="${i < 2 ? "#d7dcf3" : "none"}" stroke="#9a94d9" stroke-width="1.5"/>`,
        )
        .join(""),
  ],
  [
    "“What does this error mean?”",
    "Tells you in plain words, and what to do next.",
    paper("#cfd3e4") +
      box(24, 14, 70, 44) +
      '<circle cx="38" cy="29" r="6" fill="#f0564f"/>' +
      box(50, 25, 34, 4, "#9b98b6") +
      box(50, 34, 24, 4, "#cacdde") +
      box(64, 44, 22, 8, "#4e45bf"),
  ],
];
if (typeof module !== "undefined") module.exports = { examples };
