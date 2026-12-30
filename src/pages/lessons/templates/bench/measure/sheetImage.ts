/** Fișa ca imagine PNG, făcută direct în browser: nu pleacă nicăieri de pe dispozitiv. */

const WIDTH = 600;
/** Mai clară decât pe ecran, dar sub limita de desen a telefoanelor */
const SHARP = 2;

/** „Din ce metal e fiecare corp?” → „fisa-din-ce-metal-e-fiecare-corp.png” */
export const fileNameOf = (title: string, variant: number) =>
  `fisa-${title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${variant}.png`;

/** Imaginea nu vede foile de stil ale paginii, deci fiecare element își ia stilul cu el */
function withOwnStyles(copy: HTMLElement) {
  const all = [copy, ...copy.querySelectorAll<HTMLElement | SVGElement>("*")];
  const styles = all.map((element) => {
    const style = getComputedStyle(element);
    return Array.from(style).filter((name) => !/^(-webkit-|animation|transition)/.test(name)).map((name) => `${name}:${style.getPropertyValue(name)}`).join(";");
  });
  all.forEach((element, i) => element.setAttribute("style", styles[i]));
}

async function draw(paper: HTMLElement): Promise<Blob> {
  // O copie cu lățime fixă, în afara ecranului: imaginea arată la fel de pe orice telefon
  const copy = paper.cloneNode(true) as HTMLElement;
  copy.classList.add("is-image");
  copy.style.width = `${WIDTH}px`;
  paper.after(copy);
  let height: number;
  try {
    copy.querySelectorAll("input").forEach((input) => input.setAttribute("value", input.value));
    height = Math.ceil(copy.getBoundingClientRect().height);
    withOwnStyles(copy);
  } finally {
    copy.remove();
  }
  Object.assign(copy.style, { position: "static", margin: "0", inset: "auto" });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(copy)}</foreignObject></svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * SHARP;
  canvas.height = height * SHARP;
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("Imagine goală"))), "image/png"));
}

/** Descarcă fișa; dacă browserul nu poate face imaginea, promisiunea e respinsă. */
export async function saveSheet(paper: HTMLElement, fileName: string) {
  const url = URL.createObjectURL(await draw(paper));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
