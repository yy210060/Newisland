import { english, t } from './language.js';
import { escapeHtml as esc, externalLink } from './ui.js';
import { textBlockAttributes } from './text-selection.js';
import { portraitDescriptions } from './portrait-descriptions.js';

const photos = {
  "figure-1": {
    "src": "/portraits/figure-1.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Ruth_Bader_Ginsburg_2016_portrait.jpg",
    "credit": "Supreme Court of the United States, Photographer: Steve Petteway [1]",
    "license": "Public domain",
    "licenseUrl": ""
  },
  "figure-2": {
    "src": "/portraits/figure-2.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Harvey_Milk_in_front_of_camera_shop_November_1977_(cropped).jpg",
    "credit": "Unknown author Unknown author",
    "license": "Public domain",
    "licenseUrl": ""
  },
  "figure-3": {
    "src": "/portraits/figure-3.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Nelson_Mandela_1994.jpg",
    "credit": "Kingkongphoto & www.celebrity-photos.com from Laurel",
    "license": "CC BY-SA 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0"
  },
  "figure-4": {
    "src": "/portraits/figure-4.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Archbishop-Tutu-medium.jpg",
    "credit": "Benny Gool",
    "license": "Public domain",
    "licenseUrl": ""
  },
  "figure-5": {
    "src": "/portraits/figure-5.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Fridtjof_Nansen_LOC_03377u-3.jpg",
    "credit": "Henry Van der Weyde",
    "license": "Public domain",
    "licenseUrl": ""
  },
  "figure-6": {
    "src": "/portraits/figure-6.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Yusra_Mardini_Olimpics_(crop).jpg",
    "credit": "UNO Brasil",
    "license": "CC BY 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/3.0"
  },
  "figure-7": {
    "src": "/portraits/figure-7.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Judith_Heumann,_2014_(cropped).jpg",
    "credit": "East Asia and Pacific Media Hub U.S. Department of State",
    "license": "Public domain",
    "licenseUrl": ""
  },
  "figure-8": {
    "src": "/portraits/figure-8.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Edward_V_Roberts_(1981)_(2).jpg",
    "credit": "Photographs by William Bronston, working for the California Department of Rehabilitation. Book published by the California Department of Rehabilitation.",
    "license": "Public domain",
    "licenseUrl": ""
  },
  "figure-9": {
    "src": "/portraits/figure-9.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Malala_Yousafzai_2023_portrait_2x3.jpg",
    "credit": "flowcomm",
    "license": "CC BY 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0"
  },
  "figure-10": {
    "src": "/portraits/figure-10.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Kailash_Satyarthi,_August_2023.jpg",
    "credit": "Lula Oficial",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "figure-11": {
    "src": "/portraits/figure-11.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Liu_Xiaobo_portrait_(cropped).jpg",
    "credit": "FHKE",
    "license": "CC BY-SA 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0"
  },
  "figure-12": {
    "src": "/portraits/figure-12.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Narges_Mohammadi_(cropped).jpg",
    "credit": "VOA",
    "license": "Public domain",
    "licenseUrl": ""
  },
  "figure-13": {
    "src": "/portraits/figure-13.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Cesar_Chavez_40915a_(cropped2)(c).tif",
    "credit": "Trikosko, Marion S., photographer",
    "license": "Public domain",
    "licenseUrl": ""
  },
  "figure-14": {
    "src": "/portraits/figure-14.webp",
    "source": "https://commons.wikimedia.org/wiki/File:PERKINS,_FRANCES_LCCN2016862692_(cropped).jpg",
    "credit": "Harris & Ewing, photographer",
    "license": "Public domain",
    "licenseUrl": ""
  },
  "figure-15": {
    "src": "/portraits/figure-15.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Rigoberta_Menchu_Tum.JPG",
    "credit": "Freddyballo",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
  },
  "figure-16": {
    "src": "/portraits/figure-16.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Nemonte_Nenquimo_2020_UNEP_Champions_of_the_Earth_laureate_credit_UNEP020-compressed.jpg",
    "credit": "PNUMA",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "figure-17": {
    "src": "/portraits/figure-17.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Jane_Jacobs.jpg",
    "credit": "Phil Stanziola",
    "license": "Public domain",
    "licenseUrl": ""
  },
  "figure-18": {
    "src": "/portraits/figure-18.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Jane_Addams_-_Bain_News_Service.jpg",
    "credit": "Adam Cuerden",
    "license": "Public domain",
    "licenseUrl": ""
  },
  "figure-19": {
    "src": "/portraits/figure-19.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Wangari_Maathai_in_2001.jpg",
    "credit": "Kingkongphoto & www.celebrity-photos.com from Laurel Maryland, USA",
    "license": "CC BY-SA 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0"
  },
  "figure-20": {
    "src": "/portraits/figure-20.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Rachel-Carson.jpg",
    "credit": "U.S. Fish and Wildlife Service",
    "license": "Public domain",
    "licenseUrl": ""
  },
  "figure-21": {
    "src": "/portraits/figure-21.webp",
    "source": "https://commons.wikimedia.org/wiki/File:%E7%A5%81%E5%AE%B6%E5%A8%81_(cropped).jpg",
    "credit": "KOKUYO",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "figure-22": {"src": "/portraits/figure-22.webp", "source": "https://commons.wikimedia.org/wiki/File:%E5%88%9D%E4%B8%AD%E6%99%82%E6%9C%9F%E9%84%AD%E5%8D%97%E6%A6%95.jpg", "credit": "攝影者不詳 · 鄭南榕初中時期", "license": "Public domain", "licenseUrl": "https://creativecommons.org/publicdomain/mark/1.0/"},
  "figure-23": {
    "src": "/portraits/figure-23.webp",
    "source": "https://commons.wikimedia.org/wiki/File:%E5%91%82%E7%A7%80%E8%93%AE%E5%89%AF%E7%B8%BD%E7%B5%B1_1.jpg",
    "credit": "外交部",
    "license": "Attribution",
    "licenseUrl": ""
  },
  "figure-24": {
    "src": "/portraits/figure-24.webp",
    "source": "https://commons.wikimedia.org/wiki/File:12.29_%E7%B8%BD%E7%B5%B1%E5%87%BA%E5%B8%AD%E3%80%8C%E7%B8%BD%E7%B5%B1%E5%BA%9C%E4%BA%BA%E6%AC%8A%E8%AB%AE%E8%A9%A2%E5%A7%94%E5%93%A1%E6%9C%83%E7%AC%AC%E4%BA%8C%E5%8D%81%E4%BA%94%E6%AC%A1%E5%A7%94%E5%93%A1%E6%9C%83%E8%AD%B0%E3%80%8D%E4%B8%A6%E9%A0%92%E7%99%BC%E8%81%98%E6%9B%B8,%E7%94%B1%E6%9C%AC%E5%B1%86%E4%BA%BA%E6%AC%8A%E8%AB%AE%E5%A7%94%E6%9D%B1%E5%90%B3%E5%A4%A7%E5%AD%B8%E6%94%BF%E6%B2%BB%E7%B3%BB%E9%BB%83%E9%BB%98%E6%95%99%E6%8E%88%E4%BB%A3%E8%A1%A8%E6%8E%A5%E5%8F%97_(31953448795).jpg",
    "credit": "總統府",
    "license": "CC BY 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0"
  },
  "figure-25": {
    "src": "/portraits/figure-25.webp",
    "source": "https://commons.wikimedia.org/wiki/File:Suming_Rupi_at_Amis_Music_Festival_2016_IMF1752_(edited).jpg",
    "credit": "HaeB",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "figure-26": {
    "src": "/portraits/figure-26.webp",
    "source": "https://commons.wikimedia.org/wiki/File:%E4%B8%BB%E4%BB%BB%E5%A7%94%E5%93%A1%E9%99%B3%E8%8F%8A_(cropped).jpg",
    "credit": "監察院國家人權委員會",
    "license": "Attribution",
    "licenseUrl": ""
  }
};
export function figurePhoto(id) { return photos[id]; }
export function directoryFigurePhoto(id) { return id === 'figure-22' ? undefined : figurePhoto(id); }

// English narration is generated offline from the published transcript using
// Kokoro 82M v1.0 (af_heart). Native players also work without a system voice.
function englishTrack(id, name, descriptionId) {
  if (!english || !Object.hasOwn(portraitDescriptions, id)) return '';
  const subject = esc(t(name));
  return `<details class="portrait-listen" lang="en">
      <summary>Audio description (English)<span class="visually-hidden">, ${subject}</span></summary>
      <audio src="/portraits/audio/en/${id}.mp3" controls preload="none" aria-label="Audio description of ${subject} (English)" aria-details="${esc(descriptionId)}"></audio>
    </details>`;
}

export function figurePortrait(person, { selectable = false } = {}) {
  const photo = figurePhoto(person.id);
  if (!photo) return `<p class="profile-note">${externalLink(['查看歷史影像與人物資料', person.source], 'source-link')}</p>`;
  const description = portraitDescriptions[person.id];
  const descriptionId = `${selectable ? 'atlas' : 'profile'}-portrait-description-${person.id}`;
  const name = esc(person.name);
  const textBlock = selectable ? ' ' + textBlockAttributes : '';
  const childhood = person.id === 'figure-22';
  const portrait = `<figure class="figure-photo">
    <img src="${esc(photo.src)}" alt="${name}${childhood ? '初中時期的照片' : '的照片'}"${description ? ` aria-details="${descriptionId}" aria-describedby="${descriptionId}"` : ''} width="360" height="360" loading="lazy">
    <figcaption${textBlock}>${externalLink([photo.credit, photo.source], 'source-link')}
      · ${photo.licenseUrl ? externalLink([photo.license, photo.licenseUrl], 'source-link') : esc(photo.license)} · 展示尺寸已調整</figcaption>
  </figure>${description ? `<div class="portrait-description">
    ${englishTrack(person.id, person.name, descriptionId)}
    <details class="portrait-listen" data-portrait="${person.id}" data-portrait-name="${name}">
      <summary>口述影像<span class="visually-hidden">，${name}</span></summary>
      <audio src="/portraits/audio/${person.id}.mp3" controls preload="none" aria-label="${name}的口述影像" aria-details="${descriptionId}"></audio>
    </details>
    <p id="${descriptionId}"${textBlock}>${esc(description)}</p>
  </div>` : ''}`;
  if (!childhood) return portrait;
  return `<p class="profile-note"${textBlock}>${externalLink(['觀看鄭南榕成年肖像（總統府追思會影像）', 'https://www.flickr.com/photos/presidentialoffice/27420024678/'], 'source-link')}
    ${externalLink(['查閱鄭南榕與《自由時代》典藏', 'https://www.drnh.gov.tw/p/405-1003-16400%2Cc183.php?Lang=zh-tw'], 'source-link')}</p>
    <details${selectable ? ' open' : ''}><summary>補充資料　鄭南榕初中時期的照片</summary>${portrait}</details>`;
}

export function pausePortraitAudio(root) {
  for (const audio of root.querySelectorAll('.portrait-listen audio')) audio.pause();
}

export function installPortraitAudio() {
  // The static atlas is rendered at build time in Chinese. Dynamic profiles
  // already include the localized player when figurePortrait runs.
  if (english) {
    for (const entry of document.querySelectorAll('.portrait-listen[data-portrait]')) {
      if (entry.previousElementSibling?.matches('.portrait-listen[lang="en"]')) continue;
      const { portrait, portraitName } = entry.dataset;
      const descriptionId = entry.querySelector('audio').getAttribute('aria-details');
      entry.insertAdjacentHTML('beforebegin', englishTrack(portrait, portraitName, descriptionId));
    }
  }
  window.addEventListener('pagehide', () => pausePortraitAudio(document));
  document.addEventListener('play', ({ target }) => {
    if (!target.matches('.portrait-listen audio')) return;
    for (const audio of document.querySelectorAll('.portrait-listen audio')) {
      if (audio !== target) audio.pause();
    }
  }, true);
  document.addEventListener('toggle', ({ target }) => {
    // Also handle the outer disclosure around the supplementary school photo.
    if (target.matches('details:not([open])')) pausePortraitAudio(target);
  }, true);
}
