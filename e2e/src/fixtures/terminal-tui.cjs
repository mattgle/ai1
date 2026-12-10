const fs = require("node:fs");

const stateFile = process.argv[2];
let paints = 0;
let input = "";

function render() {
  const { columns: cols, rows } = process.stdout;
  paints += 1;
  let output = "\x1b[2J";
  for (let row = 1; row <= rows; row++) {
    const label =
      row === 1 ? `SIZE ${cols}x${rows} INPUT ${JSON.stringify(input).slice(1, -1)} ` : `ROW ${row} `;
    output += `\x1b[${row};1H${label.padEnd(cols - 1, ".").slice(0, cols - 1)}#`;
  }
  process.stdout.write(output);
  fs.writeFileSync(`${stateFile}.tmp`, JSON.stringify({ pid: process.pid, cols, rows, paints, input }));
  fs.renameSync(`${stateFile}.tmp`, stateFile);
}

process.stdin.setRawMode(true);
process.stdin.resume();
process.stdout.write("\x1b[?1049h\x1b[?25l");
if (process.argv[3] === "--mouse") process.stdout.write("\x1b[?1000h\x1b[?1006h");
process.stdout.on("resize", render);
process.stdin.on("data", (data) => {
  const text = data.toString();
  if (text.includes("q")) {
    process.stdout.write("\x1b[?1000l\x1b[?1006l\x1b[?25h\x1b[?1049l");
    process.stdin.setRawMode(false);
    process.exit(0);
  }
  input += text;
  render();
});
render();
