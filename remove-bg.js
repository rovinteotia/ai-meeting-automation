const sharp = require('sharp');

async function processImage() {
  try {
    const { data, info } = await sharp('documentation/logo.png')
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
      
    // Loop through pixels and make white (or near white) transparent
    for (let i = 0; i < data.length; i += info.channels) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (r > 240 && g > 240 && b > 240) {
        data[i + 3] = 0; // set alpha to 0
      }
    }

    await sharp(data, {
      raw: {
        width: info.width,
        height: info.height,
        channels: info.channels,
      }
    })
    .png()
    .toFile('public/logo.png');
    
    await sharp(data, {
      raw: {
        width: info.width,
        height: info.height,
        channels: info.channels,
      }
    })
    .png()
    .toFile('src/app/icon.png');
    
    console.log('done');
  } catch (error) {
    console.error('Error processing image:', error);
  }
}
processImage();
