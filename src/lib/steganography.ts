// Darkroom Vault LSB Steganography Engine for Zer0lab (Advanced with File & Integrity Support)

const MAGIC = [0x5a, 0x30, 0x6c]; // "Z0l"

export interface SecretPayload {
  type: 'text' | 'file';
  name?: string;
  content: string; // text or base64
}

export function embedSecret(ctx: CanvasRenderingContext2D, width: number, height: number, payload: SecretPayload): boolean {
  const jsonStr = JSON.stringify(payload);
  const encoder = new TextEncoder();
  const textBytes = encoder.encode(jsonStr);
  const totalLength = 3 + 4 + textBytes.length;

  const maxBytes = Math.floor((width * height * 3) / 8);
  if (totalLength > maxBytes) {
    console.error("Secret payload too large for image dimensions!");
    return false;
  }

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  const buffer = new Uint8Array(totalLength);
  buffer.set(MAGIC, 0);
  
  buffer[3] = (textBytes.length >> 24) & 0xff;
  buffer[4] = (textBytes.length >> 16) & 0xff;
  buffer[5] = (textBytes.length >> 8) & 0xff;
  buffer[6] = textBytes.length & 0xff;

  buffer.set(textBytes, 7);

  let byteIdx = 0;
  let bitIdx = 0;

  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      if (byteIdx >= buffer.length) break;

      const bit = (buffer[byteIdx] >> (7 - bitIdx)) & 1;
      data[i + c] = (data[i + c] & ~1) | bit;

      bitIdx++;
      if (bitIdx === 8) {
        bitIdx = 0;
        byteIdx++;
      }
    }
    if (byteIdx >= buffer.length) break;
  }

  ctx.putImageData(imgData, 0, 0);
  return true;
}

export function extractSecret(ctx: CanvasRenderingContext2D, width: number, height: number): SecretPayload | null {
  try {
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    const headerBytes = new Uint8Array(7);
    let byteIdx = 0;
    let bitIdx = 0;

    for (let i = 0; i < data.length && byteIdx < 7; i += 4) {
      for (let c = 0; c < 3 && byteIdx < 7; c++) {
        const bit = data[i + c] & 1;
        headerBytes[byteIdx] = (headerBytes[byteIdx] << 1) | bit;

        bitIdx++;
        if (bitIdx === 8) {
          bitIdx = 0;
          byteIdx++;
        }
      }
    }

    if (headerBytes[0] !== MAGIC[0] || headerBytes[1] !== MAGIC[1] || headerBytes[2] !== MAGIC[2]) {
      return null;
    }

    const payloadLength = (headerBytes[3] << 24) | (headerBytes[4] << 16) | (headerBytes[5] << 8) | headerBytes[6];
    if (payloadLength <= 0 || payloadLength > 10 * 1024 * 1024) {
      return null;
    }

    const payloadBytes = new Uint8Array(payloadLength);
    byteIdx = 0;
    bitIdx = 0;
    let totalBitsRead = 0;
    const skipBits = 56;

    let currentReadByte = 0;

    for (let i = 0; i < data.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        if (totalBitsRead >= skipBits) {
          const bit = data[i + c] & 1;
          payloadBytes[currentReadByte] = (payloadBytes[currentReadByte] << 1) | bit;
          bitIdx++;
          if (bitIdx === 8) {
            bitIdx = 0;
            currentReadByte++;
            if (currentReadByte >= payloadLength) {
              const decoder = new TextDecoder();
              const jsonStr = decoder.decode(payloadBytes);
              return JSON.parse(jsonStr) as SecretPayload;
            }
          }
        }
        totalBitsRead++;
      }
    }
    return null;
  } catch (e) {
    console.error("Extraction error:", e);
    return null;
  }
}
