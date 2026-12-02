// Erzeugt einen Ordner mit kurzen Testtönen, einer defekten und zwei zu ignorierenden Dateien.
import fs from 'node:fs';
import path from 'node:path';

function wav(seconds) {
  const rate = 22050, n = Math.round(rate * seconds), b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(8000 * Math.sin(i / 8)), 44 + i * 2);
  return b;
}

export function writeTestFolder(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const tones = [['07_Donner', 6], ['01_Glocke', 8], ['02_1-Uhr', 2], ['04_Regen', 5], ['04_3-Uhr', 5], ['03_2-Uhr', 4], ['05_Walzer', 30]];
  for (const [name, seconds] of tones) fs.writeFileSync(path.join(dir, `${name}.wav`), wav(seconds));
  for (const name of ['08_kaputt.mp3', '._01_Glocke.wav', 'notizen.txt']) fs.writeFileSync(path.join(dir, name), 'keine Audiodatei');
}

export function writeLongFolder(dir, count) {
  fs.mkdirSync(dir, { recursive: true });
  for (let i = 1; i <= count; i++) {
    const n = String(i).padStart(2, '0');
    fs.writeFileSync(path.join(dir, `${n}_Cue ${n}.wav`), wav(3));
  }
}
