export const sources = {
  cleveland: {
    id: 'cleveland',
    title: 'Cleveland Museum of Art · Water Lilies (Agapanthus)',
    url: 'https://www.clevelandart.org/art/1960.81',
  },
  yoder: {
    id: 'yoder',
    title: 'Dean Yoder and Marcia Steele · “Agapanthus” Exposed',
    url: 'https://www.clevelandart.org/articles/agapanthus-exposed',
  },
  slam: {
    id: 'slam',
    title: 'Saint Louis Art Museum · Close Look: Claude Monet’s Water Lilies',
    url: 'https://www.slam.org/explore-the-collection/close-look-claude-monet-water-lilies/',
  },
  amica: {
    id: 'amica',
    title: 'Cleveland Museum of Art · Water Lilies (AMICA collection record)',
    url: 'https://www.davidrumsey.com/amica/amico7100065-35570.html',
  },
  kelly: {
    id: 'kelly',
    title: 'Simon Kelly · Claude Monet, Water Lilies, ca. 1915–26',
    url: 'https://nelson-atkins.org/fpc/catalogue/impressionism/632/',
  },
  kelly2011: {
    id: 'kelly2011',
    title: 'Simon Kelly · Monet’s Water Lilies: The Agapanthus Triptych, p. 41',
    url: 'https://archive.org/details/9780891780953/page/n42/mode/1up',
  },
  francis: {
    id: 'francis',
    title: 'Henry S. Francis · Claude Monet Water Lilies, p. 196',
    url: 'https://archive.org/details/sim_bulletin-of-the-cleveland-museum-of-art_1960-10_47_8/page/196/mode/1up',
  },
  schafer: {
    id: 'schafer',
    title: 'Mary Schafer and Johanna Bernstein · The Evolution of Monet’s Water Lilies, figs. 14–15',
    url: 'https://archive.org/details/9780891780953/page/n60/mode/1up',
  },
};

export const topics = [
  {
    id: 'brushwork',
    terms: /brush|stroke|mark.making|texture|impasto|paint (surface|application)|paint[^?.]{0,20}(?:lilies|petals)|dabs?|笔触|厚涂|画笔|质感|肌理|怎么画/iu,
    sources: ['yoder', 'cleveland', 'francis', 'schafer'],
    en: 'Henry S. Francis describes thick paint layers and loosely circular lilies. In the lower-left X-ray, the conservators found wide sweeping marks from leaves and dense dabs from blossoms. Both belong to the agapanthus that Monet painted over.',
    zh: '亨利·弗朗西斯描述了厚厚的颜料层和大致呈圆形的睡莲。修复人员在左下方的 X 光图里看到了叶片的宽阔笔触和花朵的厚重色点，它们都属于后来被莫奈覆盖的百子莲。',
    evidenceEn: [
      'The Cleveland conservators describe a gestural surface that Monet built up through repeated revisions.',
      'In the X-ray, broad sweeping strokes beneath the lower left record the agapanthus leaves Monet originally painted.',
      'Henry S. Francis describes thick paint layers and loosely circular lily forms whose outlines stay open.',
      'Schafer and Bernstein identify dense paint dabs in the hidden agapanthus blossoms, where they appear white on the X-ray.',
    ],
    evidenceZh: [
      '克利夫兰馆的修复研究指出，莫奈反复改画形成了有动势的画面。',
      '画幅左下方的 X 光图保留了莫奈原先画百子莲叶片时留下的宽阔笔触。',
      '亨利·弗朗西斯描述了厚厚的颜料层和轮廓松散、大致呈圆形的睡莲。',
      '谢弗和伯恩斯坦指出，被盖住的百子莲花朵用了较厚的点状涂料，在 X 光影像上呈白色。',
    ],
    evidenceSources: [['yoder'], ['yoder'], ['francis'], ['schafer']],
    evidenceTerms: [
      /rework|revis|gestural|反复|修改/iu,
      /sweep|leaves|wide (?:strokes|marks)|叶片|宽阔/iu,
      /paint[^?.]{0,20}lilies|how[^?.]{0,25}brush|thick|impasto|circle|circular|轮廓|厚涂|怎么画睡莲/iu,
      /blossom|flowers|dabs|dense|花朵|色点/iu,
    ],
  },
  {
    id: 'color',
    terms: /colou?r|palette|hue|pigment|purple|violet|blue|green|light|reflection|颜料|配色|颜色|色彩|色调|反光|倒影|光线/iu,
    sources: ['amica', 'cleveland', 'francis'],
    en: 'The Cleveland collection record points to blue, violet, and green strokes that bring the pond and its reflections together. Henry S. Francis describes violet as reading close to the surface and light as seeming to penetrate the green areas. Look for the underwater fronds and the reflected clouds as different clues to depth.',
    zh: '克利夫兰馆的藏品说明指出，蓝、紫、绿的笔触把水面与倒影融在一起。亨利·弗朗西斯观察到，紫色较贴近水面，绿色中则像有光透入水下。还可以试着辨认水下的植物和映出的云彩，这两处提供了不同的深度线索。',
    evidenceEn: [
      'Blue, violet, and green strokes make the pond’s surface and its reflections hard to separate.',
      'Underwater fronds and reflected clouds suggest layers below and above the surface.',
      'Henry S. Francis describes a violet surface and light seeming to penetrate the green areas.',
    ],
    evidenceZh: [
      '蓝、紫、绿的笔触把水面与倒影融在一起。',
      '水下的植物和映出的云彩提示了水面上方和下方的不同层次。',
      '亨利·弗朗西斯观察到，紫色较贴近水面，绿色中则像有光透入水下。',
    ],
    evidenceSources: [['amica'], ['amica', 'cleveland'], ['francis']],
    evidenceTerms: [
      /palette|what colou?r|哪些颜色|配色/iu,
      /fronds|clouds|水草|倒影|云彩/iu,
      /(?:colou?r|green|violet|light)[^?.]{0,35}depth|penetrat|green|violet|紫色|绿色|透入/iu,
    ],
  },
  {
    id: 'xray',
    terms: /x[ -]?ray|radiograph|underpaint|overpaint|painted over|revis|layer|agapanthus|conserv|restor|百子莲|射线|底层|覆盖|颜料层|修复|改画|x\s*光/iu,
    sources: ['yoder', 'slam'],
    en: 'A 1921 studio photograph shows an agapanthus on the bank at the lower left of the Cleveland panel. Monet later painted over the plant, but kept the triptych’s title. The Cleveland conservators combined 84 sheets of X-ray film to see changes across the canvas. In the lower left, the broad strokes of the earlier leaves are still visible in the radiograph.',
    zh: '1921 年的工作室照片显示，克利夫兰画板左下角的池岸原本长着百子莲。莫奈后来把植物盖掉，三联画仍沿用了这个名字。馆方修复人员用 84 张 X 光底片拼出全幅影像，左下角仍看得见早先画叶片的宽大笔触。',
    evidenceEn: [
      'The X-ray reveals broad brushstrokes from agapanthus leaves that Monet painted over in the lower left of the Cleveland panel.',
      'A 1921 studio photograph shows the agapanthus on the bank in the lower left.',
      'Monet retained the title Agapanthus after covering the plant.',
      'The Cleveland conservators assembled 84 X-ray sheets to see changes across the canvas.',
    ],
    evidenceZh: [
      'X 光在克利夫兰画幅左下方发现了莫奈盖住的百子莲叶片和宽阔的笔触。',
      '1921 年的工作室照片显示，画幅左下方的池岸原先有一株百子莲。',
      '莫奈盖住了这株植物，但三联画保留了原名。',
      '修复人员用 84 张 X 光底片拼成全幅影像。',
    ],
    evidenceSources: [['yoder'], ['yoder', 'slam'], ['slam'], ['yoder']],
    evidenceTerms: [
      /reveal|show|discover|hidden|lower left|where exactly|发现|底下|藏着|具体在哪里/iu,
      /when|photo|1921|照片|哪年/iu,
      /name|title|called|名字|名称|为什么叫/iu,
      /how many|films?|84|多少|底片/iu,
    ],
  },
  {
    id: 'composition',
    terms: /compos|horizon|perspective|depth|deep|space|shore|bank|foreground|immers|panorama|scale|构图|地平线|岸边|池岸|空间|透视|深度|沉浸|尺寸|全景/iu,
    sources: ['cleveland', 'yoder', 'kelly2011'],
    en: 'The current composition leaves out the horizon and the pond banks. On an approximately 4.26-meter-wide canvas, the water feels as though it continues beyond the frame. Simon Kelly describes the agapanthus as an anchor in the foreground before Monet painted over it.',
    zh: '现在的构图省去了地平线和池岸。画幅宽约 4.26 米，水面像是延伸出了画框。西蒙·凯利指出，百子莲原本为前景提供了一个明确的参照点，后来被莫奈盖住了。',
    evidenceEn: [
      'The absence of a horizon and pond banks, together with the wide canvas, makes the water feel as though it continues beyond the frame.',
      'In the lower left Monet painted over the plant and bank, opening the view onto the pond.',
      'Simon Kelly explains that the agapanthus initially anchored the foreground before Monet removed it.',
    ],
    evidenceZh: [
      '宽阔的画面省去了地平线和池岸，让水面仿佛一直延伸到画框之外。',
      '左下方的百子莲和池岸被盖住后，视线可以直接进入池水。',
      '西蒙·凯利指出，百子莲原本为前景提供了一个明确的参照点，后来被莫奈盖住了。',
    ],
    evidenceSources: [['cleveland'], ['cleveland', 'yoder'], ['kelly2011']],
    evidenceTerms: [
      /horizon|width|wide|scale|limitless|expanse|地平线|尺寸|无边|宽阔/iu,
      /view|opening|lower left|左下|打开/iu,
      /anchor|foreground|参照|前景/iu,
    ],
  },
  {
    id: 'identity',
    terms: /triptych|which (one|painting|panel)|when|who (was|is|painted)|where|what is|studio|cleveland|kansas|nelson|louis|三联|哪一幅|哪一年|时间|左幅|左联|克利夫兰|展出|馆藏/iu,
    sources: ['cleveland', 'kelly'],
    en: 'Claude Monet’s Water Lilies (Agapanthus), ca. 1915–26, is the left panel of the Agapanthus triptych. It is oil on canvas and measures 201.3 × 425.6 cm unframed. The Saint Louis Art Museum has the middle panel, and the Nelson-Atkins Museum of Art in Kansas City has the right panel.',
    zh: '克劳德·莫奈的《睡莲（百子莲）》约作于 1915 至 1926 年，是《百子莲》三联画的左幅，布面油画，未装框尺寸为 201.3 × 425.6 厘米。中幅藏于圣路易斯艺术博物馆，右幅藏于堪萨斯城的纳尔逊–阿特金斯艺术博物馆。',
    evidenceEn: [
      'Claude Monet worked on the Cleveland panel of Water Lilies (Agapanthus) around 1915 to 1926.',
      'The Cleveland panel is oil on canvas and measures 201.3 by 425.6 centimeters unframed.',
      'Cleveland has the left panel, Saint Louis has the middle panel, and the Nelson-Atkins Museum of Art in Kansas City has the right panel.',
    ],
    evidenceZh: [
      '克劳德·莫奈约于 1915 至 1926 年创作克利夫兰馆这幅《睡莲（百子莲）》。',
      '克利夫兰画幅为布面油画，未装框尺寸为 201.3 × 425.6 厘米。',
      '三联画左幅在克利夫兰，中幅在圣路易斯，右幅在堪萨斯城。',
    ],
  },
];

