'use strict';

const byId = (id) => document.getElementById(id);
const original = byId('original');
const result = byId('result');
const palette = [];
let basename = 'image';
let busy = false;
let hasImage = false;
let hasResult = false;
let vectorExport = null;

const tabs = Array.from(document.querySelectorAll('.tool-tabs [role="tab"]'));

function selectToolTab(selected) {
  for (const tab of tabs) {
    const active = tab === selected;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    byId(tab.getAttribute('aria-controls')).hidden = !active;
  }
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectToolTab(tab));
  tab.addEventListener('keydown', (event) => {
    let next;
    switch (event.key) {
      case 'ArrowLeft': next = (index - 1 + tabs.length) % tabs.length; break;
      case 'ArrowRight': next = (index + 1) % tabs.length; break;
      case 'Home': next = 0; break;
      case 'End': next = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    selectToolTab(tabs[next]);
    tabs[next].focus();
  });
});

function status(message, error = false) {
  byId('status').textContent = message;
  byId('status').dataset.error = error;
}

function refreshControls() {
  byId('recolor').disabled = busy || !hasImage || palette.length === 0;
  byId('gradient').disabled = busy || !hasImage || palette.length === 0;
  byId('pixelate').disabled = busy || !hasImage;
  byId('ascii-generate').disabled = busy || !hasImage;
  byId('halftone-generate').disabled = busy || !hasImage;
  byId('png').disabled = busy || !hasResult;
  byId('svg').disabled = busy || !hasResult;
  byId('continue-processing').disabled = busy || !hasResult;
  for (const control of document.querySelectorAll('#sample, input, #ascii-weight, #palette button, #color-form button')) {
    control.disabled = busy || control.dataset.edge === 'true';
  }
}

async function perform(message, operation) {
  if (busy) return;
  busy = true;
  refreshControls();
  status(message);
  try {
    await new Promise((resolve) => setTimeout(resolve, 25));
    status(await operation());
  } catch (error) {
    status(error.message || '操作失敗，請再試一次。', true);
  } finally {
    busy = false;
    refreshControls();
  }
}

function showCanvas(canvas, visible, pixelated = false) {
  canvas.hidden = !visible;
  canvas.classList.toggle('pixelated', pixelated);
  byId(`${canvas.id}-empty`).hidden = visible;
  byId(`${canvas.id}-size`).textContent = visible ? `${canvas.width} × ${canvas.height}` : '';
}

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('無法建立圖片畫布。');
  return context;
}

function copyImage(canvas, source) {
  canvas.width = source.width;
  canvas.height = source.height;
  canvas.getContext('2d').drawImage(source, 0, 0);
}

function showSource(title, pixelated = false) {
  byId('source-title').textContent = title;
  original.setAttribute('aria-label', title);
  showCanvas(original, true, pixelated);
}

async function loadImage(url, name, sample = false) {
  await perform('正在載入圖片…', async () => {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new Error('無法開啟圖片，請確認檔案格式與內容。');
    }
    const { naturalWidth: width, naturalHeight: height } = image;
    if (width * height > 32_000_000 || Math.max(width, height) > 16384) {
      throw new Error('圖片太大，請先縮小至 3,200 萬像素以內，且長寬都不得超過 16,384 像素。');
    }
    const context = surface(width, height);
    context.drawImage(image, 0, 0);
    copyImage(original, context.canvas);
    result.width = result.height = 1;
    basename = name.replace(/\.[^.]+$/, '') || 'image';
    byId('filename').textContent = name;
    hasImage = true;
    hasResult = false;
    vectorExport = null;
    showSource('原始圖片');
    showCanvas(result, false);
    if (sample && !palette.length) {
      palette.push('#1E3344', '#557F91', '#A9CCD1', '#F2D9AD', '#FBF4E6');
      renderPalette();
    }
    return '圖片已載入。';
  });
}

function bindFile(id, handler) {
  byId(id).addEventListener('change', async (event) => {
    const input = event.currentTarget;
    const file = input.files[0];
    input.value = '';
    if (file) await handler(file);
  });
}

bindFile('image-file', async (file) => {
  const url = URL.createObjectURL(file);
  try {
    await loadImage(url, file.name);
  } finally {
    URL.revokeObjectURL(url);
  }
});
byId('sample').onclick = () => loadImage('./sample.png', 'sample.png', true);

byId('continue-processing').onclick = () => {
  if (!hasResult) return;
  return perform('正在更新輸入圖片…', () => {
    copyImage(original, result);
    showSource('輸入圖片（處理結果）', result.classList.contains('pixelated'));
    return '已將處理結果設為輸入圖片，可切換工具繼續處理。';
  });
};

function readHex(input) {
  const code = String(input).trim().toUpperCase();
  if (!/^#[0-9A-F]{6}$/.test(code)) throw new Error('請使用 #RRGGBB 格式的色碼。');
  return code;
}

function renderPalette() {
  const list = byId('palette');
  list.replaceChildren();
  palette.forEach((color, index) => {
    const item = document.createElement('li');
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.style.backgroundColor = color;
    const label = document.createElement('code');
    label.textContent = color;
    item.append(swatch, label);

    for (const [symbol, action, offset] of [['↑', '上移', -1], ['↓', '下移', 1], ['×', '移除', 0]]) {
      const button = document.createElement('button');
      const target = index + offset;
      button.type = 'button';
      button.textContent = symbol;
      button.setAttribute('aria-label', `${action} ${color}`);
      button.dataset.edge = target < 0 || target >= palette.length;
      button.onclick = () => {
        const [removed] = palette.splice(index, 1);
        if (offset) palette.splice(target, 0, removed);
        renderPalette();
        const next = list.children[Math.min(target, palette.length - 1)];
        (next?.querySelector('button:not(:disabled)') || byId('hex')).focus();
        status(offset ? '已調整色票順序。' : '已移除色票。');
      };
      item.append(button);
    }
    list.append(item);
  });
  refreshControls();
}

byId('picker').oninput = (event) => { byId('hex').value = event.target.value.toUpperCase(); };
byId('color-form').onsubmit = (event) => {
  event.preventDefault();
  if (busy) return;
  try {
    const field = byId('hex');
    palette.push(readHex(field.value.trim() || byId('picker').value));
    field.value = '';
    renderPalette();
    status('已新增色票。');
  } catch (error) {
    status(error.message, true);
  }
};
bindFile('excel-file', (file) => perform('正在讀取工作簿…', async () => {
  if (!window.XLSX) throw new Error('Excel 讀取元件未載入。');
  if (!/\.xlsx?$/i.test(file.name)) throw new Error('請選擇 .xls 或 .xlsx 檔案。');
  const workbook = XLSX.read(await file.arrayBuffer(), { sheets: 0 });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const cells = Object.keys(sheet || {}).filter((address) => /^A[1-9]\d*$/.test(address));
  cells.sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  const colors = cells.map((key) => sheet[key].v)
    .filter((value) => value != null && String(value).trim() !== '').map(readHex);
  if (!colors.length) throw new Error('第一張工作表的 A 欄沒有色碼。');
  for (const color of colors) palette.push(color);
  renderPalette();
  return `已匯入 ${colors.length} 個色票。`;
}));

function rgbFromHex(code) {
  return [1, 3, 5].map((index) => parseInt(code.slice(index, index + 2), 16));
}

function nearestColor(red, green, blue, colors) {
  let nearest = colors[0];
  let bestDistance = Infinity;
  for (const color of colors) {
    const distance = (red - color[0]) ** 2 + (green - color[1]) ** 2 + (blue - color[2]) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      nearest = color;
      if (distance === 0) break;
    }
  }
  return nearest;
}

function gradientBrightness(red, green, blue) {
  return .299 * red + .587 * green + .114 * blue;
}

function singleSwatchTable(color) {
  const [red, green, blue] = color;
  const swatchBrightness = gradientBrightness(red, green, blue);
  return Array.from({ length: 256 }, (_, gray) => {
    if (red === green && green === blue) return [gray, gray, gray];
    // Place the swatch at its own brightness between black and white.
    if (gray <= swatchBrightness) {
      return color.map((channel) => Math.round(channel * gray / swatchBrightness));
    }
    const ratio = (gray - swatchBrightness) / (255 - swatchBrightness);
    return color.map((channel) => Math.round(channel + (255 - channel) * ratio));
  });
}

function gradientTable(colors) {
  if (colors.length === 1) return singleSwatchTable(colors[0]);
  return Array.from({ length: 256 }, (_, gray) => {
    const position = gray * (colors.length - 1) / 255;
    const index = Math.min(Math.floor(position), colors.length - 2);
    const ratio = position - index;
    return colors[index].map((channel, offset) => Math.floor(channel * (1 - ratio) + colors[index + 1][offset] * ratio));
  });
}

const yieldToUI = () => new Promise((resolve) => setTimeout(resolve, 0));

function applyPalette(mode) {
  return perform('正在處理圖片…', async () => {
    const { width, height } = original;
    const image = original.getContext('2d').getImageData(0, 0, width, height);
    const colors = palette.map(rgbFromHex);
    const gradient = mode === 'gradient' ? gradientTable(colors) : null;
    const cachedColors = new Map();
    const { data } = image;
    const batch = gradient ? 262144 : Math.max(512, Math.min(65536, Math.floor(2_000_000 / colors.length)));
    for (let index = 0; index < data.length; index += 4) {
      const red = data[index];
      const green = data[index + 1];
      const blue = data[index + 2];
      let color;
      if (gradient) {
        color = gradient[Math.round(gradientBrightness(red, green, blue))];
      } else {
        const key = (red << 16) | (green << 8) | blue;
        color = cachedColors.get(key);
        if (!color) {
          color = nearestColor(red, green, blue, colors);
          if (cachedColors.size < 65536) cachedColors.set(key, color);
        }
      }
      data[index] = color[0];
      data[index + 1] = color[1];
      data[index + 2] = color[2];
      if (index && index % (batch * 4) === 0) await yieldToUI();
    }
    result.width = width;
    result.height = height;
    result.getContext('2d').putImageData(image, 0, 0);
    vectorExport = null;
    hasResult = true;
    showCanvas(result, true);
    return gradient ? '漸層映射完成。' : '重新著色完成。';
  });
}

byId('recolor').onclick = () => applyPalette('recolor');
byId('gradient').onclick = () => applyPalette('gradient');
byId('pixelate').onclick = () => perform('正在像素化…', () => {
  const width = byId('grid-width').valueAsNumber;
  if (!Number.isInteger(width) || width < 1 || width > 2048) throw new Error('請輸入 1 到 2048 之間的整數。');
  if (width > original.width) throw new Error('格數不能超過左側輸入圖片的寬度。');
  const height = Math.max(1, Math.round(original.height * width / original.width));
  const context = surface(width, height);
  context.imageSmoothingQuality = 'low';
  context.drawImage(original, 0, 0, width, height);
  copyImage(result, context.canvas);
  vectorExport = null;
  hasResult = true;
  showCanvas(result, true, true);
  return '像素化完成。';
});

function sampleGrid(columns, rows) {
  const sampled = surface(columns, rows);
  // Keep sampled colors on the source palette when rescaling the image.
  sampled.imageSmoothingEnabled = false;
  sampled.drawImage(original, 0, 0, columns, rows);
  return sampled.getImageData(0, 0, columns, rows).data;
}

function pixelLuminance(data, index) {
  return (.2126 * data[index] + .7152 * data[index + 1] + .0722 * data[index + 2]) / 255;
}

function pixelColor(data, index) {
  return `rgb(${data[index]}, ${data[index + 1]}, ${data[index + 2]})`;
}

function svgPaint(color, opacity) {
  return `fill="${color}"${opacity === 1 ? '' : ` fill-opacity="${opacity.toFixed(4)}"`}`;
}

function asciiGrid(glyphs, scale) {
  const columns = byId('ascii-columns').valueAsNumber;
  const glyphWidth = Math.max(asciiFont.advance, ...glyphs.map((glyph) => glyph[3]));
  const glyphHeight = Math.max(asciiFont.units, ...glyphs.map((glyph) => glyph[4]));
  const cellWidth = glyphWidth * scale + byId('ascii-spacing').valueAsNumber;
  const cellHeight = glyphHeight * scale + byId('ascii-leading').valueAsNumber;
  const rows = Math.max(1, Math.round(columns * cellWidth * original.height / (original.width * cellHeight)));
  const width = Math.ceil(columns * cellWidth);
  const height = Math.ceil(rows * cellHeight);
  if (columns * rows > 65536 || width * height > 32_000_000 || Math.max(width, height) > 16384) {
    throw new Error('點陣尺寸太大，請減少格數、字級或間距。');
  }
  return { columns, rows, width, height, cellWidth, cellHeight };
}

byId('ascii-form').onsubmit = (event) => {
  event.preventDefault();
  if (!hasImage) return;
  return perform('正在產生 ASCII 點陣…', async () => {
    const characters = [...byId('ascii-characters').value];
    const font = asciiFont.weights[byId('ascii-weight').value];
    const uniqueCharacters = [...new Set(characters)];
    const glyphs = uniqueCharacters.map((character) => font[character]);
    const glyphIndices = new Map(uniqueCharacters.map((character, index) => [character, index]));
    const ramp = characters.map((character) => glyphIndices.get(character));
    const scale = byId('ascii-size').valueAsNumber / asciiFont.units;
    const { columns, rows, width, height, cellWidth, cellHeight } = asciiGrid(glyphs, scale);
    const data = sampleGrid(columns, rows);
    const preview = surface(width, height);
    const paths = glyphs.map(([path]) => new Path2D(path));
    const copies = [];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const index = (row * columns + column) * 4;
        if (!data[index + 3]) continue;
        const opacity = data[index + 3] / 255;
        const color = pixelColor(data, index);
        const tone = Math.min(ramp.length - 1, Math.floor(pixelLuminance(data, index) * ramp.length));
        const glyphIndex = ramp[tone];
        const [, centerX, centerY] = glyphs[glyphIndex];
        const x = (column + .5) * cellWidth - centerX * scale;
        const y = (row + .5) * cellHeight + centerY * scale;
        preview.setTransform(scale, 0, 0, -scale, x, y);
        preview.fillStyle = color;
        preview.globalAlpha = opacity;
        preview.fill(paths[glyphIndex]);
        copies.push(`<use xlink:href="#glyph-${glyphIndex}" x="${x.toFixed(3)}" y="${y.toFixed(3)}" ${svgPaint(color, opacity)}/>\n`);
      }
      if (row % 32 === 31) await yieldToUI();
    }
    if (!copies.length) throw new Error('這個格數下沒有可繪製的字元，請增加格數或選擇其他圖片。');
    copyImage(result, preview.canvas);
    vectorExport = () => svgFromAscii({ width, height, glyphs, scale, copies });
    hasResult = true;
    showCanvas(result, true);
    return 'ASCII 點陣已產生。';
  });
};

for (const slider of byId('halftone-form').querySelectorAll('input[type="range"]')) {
  const value = slider.closest('label').querySelector('.halftone-slider-value');
  const updateValue = () => { value.textContent = slider.value + slider.dataset.unit; };
  slider.addEventListener('input', updateValue);
  updateValue();
}

byId('halftone-form').onsubmit = (event) => {
  event.preventDefault();
  if (!hasImage) return;
  return perform('正在產生半色調…', async () => {
    const columns = byId('halftone-columns').valueAsNumber;
    const cutoff = byId('halftone-cutoff').valueAsNumber / 100;
    const diameterRatio = byId('halftone-diameter').valueAsNumber / 100;
    const rows = Math.max(1, Math.round(columns * original.height / original.width));
    const cell = 12;
    const width = columns * cell;
    const height = rows * cell;
    if (columns * rows > 65536 || height > 16384) {
      throw new Error('網屏尺寸太大，請減少橫向網點數。');
    }

    const data = sampleGrid(columns, rows);
    const preview = surface(width, height);
    const circles = [];
    const maxRadius = cell * diameterRatio / 2;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const index = (row * columns + column) * 4;
        if (!data[index + 3]) continue;
        const opacity = data[index + 3] / 255;
        const luminance = pixelLuminance(data, index);
        if (luminance >= cutoff) continue;
        // 圓面積與暗度成正比。
        const radius = Number((maxRadius * Math.sqrt(1 - luminance / cutoff)).toFixed(3));
        if (!radius) continue;
        const x = (column + .5) * cell;
        const y = (row + .5) * cell;
        const color = pixelColor(data, index);
        preview.beginPath();
        preview.arc(x, y, radius, 0, 2 * Math.PI);
        preview.fillStyle = color;
        preview.globalAlpha = opacity;
        preview.fill();
        circles.push(`<circle cx="${x}" cy="${y}" r="${radius}" ${svgPaint(color, opacity)}/>\n`);
      }
      if (row % 32 === 31) await yieldToUI();
    }
    if (!circles.length) throw new Error('目前設定沒有可繪製的網點，請提高亮度臨界值或換一張圖片。');

    copyImage(result, preview.canvas);
    vectorExport = () => new Blob([
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n`,
      circles.join(''), '</svg>\n',
    ], { type: 'image/svg+xml' });
    hasResult = true;
    showCanvas(result, true);
    return '半色調已產生。';
  });
};

function svgFromAscii({ width, height, glyphs, scale, copies }) {
  const header = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n`;
  const definitions = glyphs.map(([path], index) =>
    `<path id="glyph-${index}" d="${path}" transform="scale(${scale} ${-scale})"/>\n`);
  return new Blob([header, '<defs>\n', definitions.join(''), '</defs>\n', copies.join(''), '</svg>\n'], { type: 'image/svg+xml' });
}

function download(blob, extension) {
  if (!blob) throw new Error('無法產生下載檔案。');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${basename}-result.${extension}`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function svgFromCanvas(canvas) {
  const { width, height } = canvas;
  const context = canvas.getContext('2d');
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">\n`];
  const rowsPerBatch = Math.max(1, Math.floor(65536 / width));
  for (let top = 0; top < height; top += rowsPerBatch) {
    const rows = Math.min(height - top, rowsPerBatch);
    const { data } = context.getImageData(0, top, width, rows);
    const rectangles = [];
    for (let row = 0; row < rows; row++) {
      for (let x = 0; x < width;) {
        const index = (row * width + x) * 4;
        const [red, green, blue, alpha] = data.subarray(index, index + 4);
        let end = x + 1;
        while (end < width) {
          const next = (row * width + end) * 4;
          if (data[next] !== red || data[next + 1] !== green || data[next + 2] !== blue || data[next + 3] !== alpha) break;
          end++;
        }
        if (alpha) {
          const fill = ((red << 16) | (green << 8) | blue).toString(16).padStart(6, '0');
          const opacity = alpha === 255 ? '' : ` fill-opacity="${(alpha / 255).toFixed(4)}"`;
          rectangles.push(`<rect x="${x}" y="${top + row}" width="${end - x}" height="1" fill="#${fill}"${opacity}/>\n`);
        }
        x = end;
      }
    }
    parts.push(new Blob([rectangles.join('')]));
    await yieldToUI();
  }
  parts.push('</svg>\n');
  return new Blob(parts, { type: 'image/svg+xml' });
}

byId('png').onclick = () => perform('正在產生 PNG…', async () => {
  const blob = await new Promise((resolve) => result.toBlob(resolve, 'image/png'));
  download(blob, 'png');
  return 'PNG 已準備下載。';
});
byId('svg').onclick = () => perform('正在產生 SVG…', async () => {
  download(vectorExport ? vectorExport() : await svgFromCanvas(result), 'svg');
  return 'SVG 已準備下載。';
});
