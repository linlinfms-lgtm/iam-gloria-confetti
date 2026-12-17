/**
 * 邓紫棋《I AM GLORIA》世界巡演彩带收集管理 - 内置数据与微缩彩带 SVG 生成器
 * 严格对应 7 行 × 6 列（共 42 款）图鉴排布
 */
(function (global) {
  'use strict';

  const COLOR_META = {
    blue: {
      id: 'blue',
      name: '霓虹蓝',
      shortName: '蓝色',
      label: '蓝色款',
      dotColor: '#2575FF',
    },
    silver: {
      id: 'silver',
      name: '珍珠银白',
      shortName: '银白',
      label: '白色/银白款',
      dotColor: '#A8B2C4',
    },
    pink: {
      id: 'pink',
      name: '樱花粉',
      shortName: '粉色',
      label: '粉色款',
      dotColor: '#F45D9C',
    },
    purple: {
      id: 'purple',
      name: '星光紫',
      shortName: '紫色',
      label: '紫色款',
      dotColor: '#8B5CF6',
    },
  };

  const COLOR_ORDER = ['blue', 'silver', 'pink', 'purple'];

  const SOURCE_PRESETS = ['现场自捡', '粉丝置换', '闲鱼/收来', '朋友赠送', '官方周边'];

  /**
   * 图案与特别纪念款分组元信息（按展示优先级排列）
   */
  const PATTERN_GROUPS = [
    {
      id: 'diamond-heart',
      title: '钻石爱心 G.E.M.',
      subtitle: '钻石爱心 + G.E.M. + 放射光芒',
    },
    {
      id: 'happy-new-year',
      title: 'HAPPY NEW YEAR',
      subtitle: '新年文字款',
    },
    {
      id: 'gem-classic',
      title: 'G.E.M. 经典大字',
      subtitle: '衬线大字款',
    },
    {
      id: 'bday-combo',
      title: '生日蛋糕 + Happy Birthday 组合款',
      subtitle: '蛋糕线稿与生日文字组合',
    },
    {
      id: 'bday-text',
      title: '生日纯文字款',
      subtitle: 'Happy Birthday! 粉色手写体',
    },
    {
      id: 'bday-cake',
      title: '生日纯蛋糕款',
      subtitle: '三层生日蛋糕线稿 · 3 根蜡烛',
    },
    {
      id: 'show-182',
      title: '182 场收官纪念款',
      subtitle: 'I AM GLORIA 182nd Show',
    },
    {
      id: 'show-100',
      title: '100 场纪念款',
      subtitle: 'I AM GLORIA 100TH 烟花背景',
    },
    {
      id: 'gloria-rays',
      title: 'I AM GLORIA 光芒款',
      subtitle: '皇冠 I AM GLORIA + 放射光芒',
    },
  ];

  /**
   * 全部 42 款内置彩带数据
   * row: 1..7, col: 1..6
   */
  const INITIAL_CONFETTI = [
    // ==================== 城市限定感谢款（26 款，全部为蓝色） ====================
    // 第 1 行
    { id: 'city-wenzhou', name: '温州', enName: 'WENZHOU', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 1, col: 1, motif: 'city' },
    { id: 'city-xiangyang', name: '襄阳', enName: 'XIANGYANG', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 1, col: 2, motif: 'city' },
    { id: 'city-hengyang', name: '衡阳', enName: 'HENGYANG', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 1, col: 3, motif: 'city' },
    { id: 'city-guiyang', name: '贵阳', enName: 'GUIYANG', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 1, col: 4, motif: 'city' },
    { id: 'city-shijiazhuang', name: '石家庄', enName: 'SHIJIAZHUANG', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 1, col: 5, motif: 'city' },
    { id: 'city-yantai', name: '烟台', enName: 'YANTAI', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 1, col: 6, motif: 'city' },

    // 第 2 行
    { id: 'city-shenyang', name: '沈阳', enName: 'SHENYANG', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 2, col: 1, motif: 'city' },
    { id: 'city-luoyang', name: '洛阳', enName: 'LUOYANG', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 2, col: 2, motif: 'city' },
    { id: 'city-ganzhou', name: '赣州', enName: 'GANZHOU', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 2, col: 3, motif: 'city' },
    { id: 'city-hongkong', name: '香港', enName: 'HONG KONG', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 2, col: 4, motif: 'city' },
    { id: 'city-xuzhou', name: '徐州', enName: 'XUZHOU', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 2, col: 5, motif: 'city' },
    { id: 'city-chengdu', name: '成都', enName: 'CHENGDU', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 2, col: 6, motif: 'city' },

    // 第 3 行
    { id: 'city-wuhan', name: '武汉', enName: 'WUHAN', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 3, col: 1, motif: 'city' },
    { id: 'city-fuzhou', name: '福州', enName: 'FUZHOU', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 3, col: 2, motif: 'city' },
    { id: 'city-nanning', name: '南宁', enName: 'NANNING', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 3, col: 3, motif: 'city' },
    { id: 'city-sanya', name: '三亚', enName: 'SANYA', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 3, col: 4, motif: 'city' },
    { id: 'city-guangzhou', name: '广州', enName: 'GUANGZHOU', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 3, col: 5, motif: 'city' },
    { id: 'city-taipei', name: '台北', enName: 'TAIPEI', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 3, col: 6, motif: 'city' },

    // 第 4 行
    { id: 'city-xiamen', name: '厦门', enName: 'XIAMEN', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 4, col: 1, motif: 'city' },
    { id: 'city-singapore', name: '新加坡', enName: 'SINGAPORE', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 4, col: 2, motif: 'city' },
    { id: 'city-kualalumpur', name: '吉隆坡', enName: 'KUALA LUMPUR', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 4, col: 3, motif: 'city' },
    { id: 'city-tianjin', name: '天津', enName: 'TIANJIN', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 4, col: 4, motif: 'city' },
    { id: 'city-nanchang', name: '南昌', enName: 'NANCHANG', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 4, col: 5, motif: 'city' },
    { id: 'city-jiaxing', name: '嘉兴', enName: 'JIAXING', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 4, col: 6, motif: 'city' },

    // 第 5 行前 2 列
    { id: 'city-chongqing', name: '重庆', enName: 'CHONGQING', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 5, col: 1, motif: 'city' },
    { id: 'city-shenzhen', name: '深圳', enName: 'SHENZHEN', category: 'city', groupId: 'city', color: 'blue', variant: '蓝色', row: 5, col: 2, motif: 'city' },

    // ==================== 图案与特别纪念款（16 款） ====================
    // 钻石爱心 G.E.M.
    {
      id: 'pat-diamond-blue',
      name: '钻石爱心 G.E.M.',
      enName: 'DIAMOND HEART',
      category: 'special',
      groupId: 'diamond-heart',
      color: 'blue',
      variant: '蓝色',
      inkStyle: 'light',
      row: 5,
      col: 4,
      motif: 'diamond-heart',
    },
    {
      id: 'pat-diamond-pink',
      name: '钻石爱心 G.E.M.',
      enName: 'DIAMOND HEART',
      category: 'special',
      groupId: 'diamond-heart',
      color: 'pink',
      variant: '粉色',
      inkStyle: 'light',
      row: 5,
      col: 5,
      motif: 'diamond-heart',
    },
    {
      id: 'pat-diamond-silver',
      name: '钻石爱心 G.E.M.',
      enName: 'DIAMOND HEART',
      category: 'special',
      groupId: 'diamond-heart',
      color: 'silver',
      variant: '白色/银白·紫印',
      inkStyle: 'purple',
      row: 5,
      col: 6,
      motif: 'diamond-heart',
    },

    // HAPPY NEW YEAR
    {
      id: 'pat-hny-blue',
      name: 'HAPPY NEW YEAR',
      enName: 'NEW YEAR',
      category: 'special',
      groupId: 'happy-new-year',
      color: 'blue',
      variant: '蓝色',
      inkStyle: 'light',
      row: 7,
      col: 2,
      motif: 'happy-new-year',
    },
    {
      id: 'pat-hny-pink',
      name: 'HAPPY NEW YEAR',
      enName: 'NEW YEAR',
      category: 'special',
      groupId: 'happy-new-year',
      color: 'pink',
      variant: '粉色',
      inkStyle: 'light',
      row: 7,
      col: 3,
      motif: 'happy-new-year',
    },
    {
      id: 'pat-hny-silver',
      name: 'HAPPY NEW YEAR',
      enName: 'NEW YEAR',
      category: 'special',
      groupId: 'happy-new-year',
      color: 'silver',
      variant: '白色/银白',
      inkStyle: 'silver',
      row: 7,
      col: 4,
      motif: 'happy-new-year',
    },

    // G.E.M. 经典大字
    {
      id: 'pat-gem-purple',
      name: 'G.E.M. 经典大字',
      enName: 'G.E.M. CLASSIC',
      category: 'special',
      groupId: 'gem-classic',
      color: 'purple',
      variant: '紫色·星光底',
      inkStyle: 'starlight',
      row: 6,
      col: 1,
      motif: 'gem-classic',
    },
    {
      id: 'pat-gem-silver',
      name: 'G.E.M. 经典大字',
      enName: 'G.E.M. CLASSIC',
      category: 'special',
      groupId: 'gem-classic',
      color: 'silver',
      variant: '白色/银白',
      inkStyle: 'silver',
      row: 6,
      col: 2,
      motif: 'gem-classic',
    },

    // 生日蛋糕 + Happy Birthday 组合款
    {
      id: 'pat-bday-combo-pink',
      name: '生日蛋糕 + Happy Birthday',
      enName: 'BIRTHDAY COMBO',
      category: 'special',
      groupId: 'bday-combo',
      color: 'pink',
      variant: '粉色·深色印',
      inkStyle: 'dark',
      row: 7,
      col: 1,
      motif: 'bday-combo',
    },
    {
      id: 'pat-bday-combo-silver',
      name: '生日蛋糕 + Happy Birthday',
      enName: 'BIRTHDAY COMBO',
      category: 'special',
      groupId: 'bday-combo',
      color: 'silver',
      variant: '白色/银白·粉色印',
      inkStyle: 'pink',
      row: 6,
      col: 6,
      motif: 'bday-combo',
    },

    // 生日纯文字款
    {
      id: 'pat-bday-text-silver',
      name: '生日纯文字款',
      enName: 'Happy Birthday!',
      category: 'special',
      groupId: 'bday-text',
      color: 'silver',
      variant: '白色/银白·粉字',
      inkStyle: 'pink',
      row: 6,
      col: 4,
      motif: 'bday-text',
    },

    // 生日纯蛋糕款
    {
      id: 'pat-bday-cake-pink',
      name: '生日纯蛋糕款',
      enName: 'BIRTHDAY CAKE',
      category: 'special',
      groupId: 'bday-cake',
      color: 'pink',
      variant: '粉色',
      inkStyle: 'dark',
      row: 6,
      col: 5,
      motif: 'bday-cake',
    },

    // 182 场收官纪念款
    {
      id: 'pat-182-purple',
      name: '182 场收官纪念款',
      enName: 'I AM GLORIA 182nd Show',
      category: 'special',
      groupId: 'show-182',
      color: 'purple',
      variant: '紫色',
      inkStyle: 'light',
      row: 7,
      col: 5,
      motif: 'show-182',
    },
    {
      id: 'pat-182-silver',
      name: '182 场收官纪念款',
      enName: 'I AM GLORIA 182nd Show',
      category: 'special',
      groupId: 'show-182',
      color: 'silver',
      variant: '白色/银白·浅银印',
      inkStyle: 'soft-silver',
      row: 7,
      col: 6,
      motif: 'show-182',
    },

    // 100 场纪念款
    {
      id: 'pat-100-purple',
      name: '100 场纪念款',
      enName: 'I AM GLORIA 100TH',
      category: 'special',
      groupId: 'show-100',
      color: 'purple',
      variant: '紫色·烟花底',
      inkStyle: 'firework',
      row: 6,
      col: 3,
      motif: 'show-100',
    },

    // I AM GLORIA 光芒款
    {
      id: 'pat-gloria-blue',
      name: 'I AM GLORIA 光芒款',
      enName: 'I AM GLORIA',
      category: 'special',
      groupId: 'gloria-rays',
      color: 'blue',
      variant: '蓝色',
      inkStyle: 'light',
      row: 5,
      col: 3,
      motif: 'gloria-rays',
    },
  ];

  function escapeXml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // 为全部 42 款内置彩带绑定像素级超分重建的高清 PNG 照片
  INITIAL_CONFETTI.forEach((item) => {
    item.image = `./assets/ribbons/${item.id}.png`;
  });

  /**
   * 为每一款彩带生成真实照片或自定义兜底 SVG 预览
   * @param {Object} item 彩带条目
   * @param {boolean} compact 是否为紧凑模式（如 7x6 陈列墙）
   * @param {string} [customPhoto] 用户上传的自定义实拍图 DataURL
   */
  function renderRibbonArtwork(item, compact, customPhoto) {
    const imgSrc = customPhoto || item.image;
    if (imgSrc) {
      const alt = escapeXml(
        item.category === 'city'
          ? `${item.name} ${item.enName || ''} 彩带实图`
          : `${item.name}（${item.variant || ''}）彩带实图`
      );
      return `<img class="ribbon-photo" src="${escapeXml(imgSrc)}" alt="${alt}" loading="lazy" decoding="async" draggable="false" />`;
    }

    const color = item.color || 'blue';
    const inkStyle = item.inkStyle || 'light';

    // 确定主印墨色
    let ink = '#FFFFFF';
    let subInk = 'rgba(255,255,255,0.82)';
    if (color === 'silver') {
      if (inkStyle === 'purple') {
        ink = '#6D3DF2';
        subInk = 'rgba(109,61,242,0.75)';
      } else if (inkStyle === 'pink') {
        ink = '#E63D85';
        subInk = 'rgba(230,61,133,0.76)';
      } else if (inkStyle === 'soft-silver') {
        ink = '#647087';
        subInk = 'rgba(100,112,135,0.72)';
      } else {
        ink = '#334155';
        subInk = 'rgba(51,65,85,0.72)';
      }
    } else if (color === 'pink' && inkStyle === 'dark') {
      ink = '#4C1430';
      subInk = 'rgba(76,20,48,0.78)';
    }

    const motif = item.motif || (item.category === 'city' ? 'city' : 'custom');

    if (motif === 'city') {
      const en = escapeXml(item.enName || item.name);
      const zh = escapeXml(item.name);
      const enSize = en.length > 10 ? 8.2 : en.length > 7 ? 9.5 : 10.8;
      if (compact) {
        return `
          <svg viewBox="0 0 120 72" class="ribbon-svg" aria-hidden="true">
            <g fill="${ink}" text-anchor="middle">
              <text x="60" y="21" font-size="6.4" font-weight="600" letter-spacing="1.6" opacity="0.78">THANK YOU</text>
              <text x="60" y="39" font-size="${en.length > 10 ? 8.2 : 10.5}" font-weight="800" letter-spacing="0.5">${en}</text>
              <line x1="34" y1="46" x2="86" y2="46" stroke="${ink}" stroke-opacity="0.35" stroke-width="0.9"/>
              <text x="60" y="61" font-size="11.5" font-weight="700" letter-spacing="1">谢谢${zh}</text>
            </g>
          </svg>`;
      }
      return `
        <svg viewBox="0 0 220 72" class="ribbon-svg" aria-hidden="true">
          <g fill="${ink}" opacity="0.22">
            <circle cx="20" cy="18" r="1.4"/><circle cx="202" cy="54" r="1.6"/><circle cx="194" cy="16" r="1.1"/>
          </g>
          <g fill="${ink}" text-anchor="middle">
            <text x="110" y="21" font-size="7.2" font-weight="600" letter-spacing="2.4" opacity="0.82">THANK YOU</text>
            <text x="110" y="38" font-size="${enSize + 2.4}" font-weight="800" letter-spacing="1.2">${en}</text>
            <line x1="66" y1="45" x2="154" y2="45" stroke="${ink}" stroke-opacity="0.34" stroke-width="0.9"/>
            <text x="110" y="60" font-size="11.5" font-weight="700" letter-spacing="1.8">谢谢${zh}</text>
          </g>
        </svg>`;
    }

    if (motif === 'diamond-heart') {
      return `
        <svg viewBox="0 0 180 72" class="ribbon-svg" aria-hidden="true">
          <g stroke="${ink}" stroke-linecap="round" fill="none" opacity="0.52" stroke-width="1.2">
            <line x1="90" y1="5" x2="90" y2="12"/><line x1="64" y1="10" x2="69" y2="16"/>
            <line x1="116" y1="10" x2="111" y2="16"/><line x1="46" y1="26" x2="54" y2="29"/>
            <line x1="134" y1="26" x2="126" y2="29"/><line x1="50" y1="48" x2="58" y2="45"/>
            <line x1="130" y1="48" x2="122" y2="45"/>
          </g>
          <path d="M90 61 L64 35 C58 28 60 17 70 15 C78 14 85 19 90 25 C95 19 102 14 110 15 C120 17 122 28 116 35 Z"
                fill="none" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>
          <path d="M64 35 L90 32 L116 35 M74 16 L79 33 L90 61 M106 16 L101 33 L90 61"
                fill="none" stroke="${ink}" stroke-width="1" opacity="0.45"/>
          <text x="90" y="42" text-anchor="middle" fill="${ink}" font-size="10.5" font-weight="800" letter-spacing="1.2">G.E.M.</text>
        </svg>`;
    }

    if (motif === 'happy-new-year') {
      return `
        <svg viewBox="0 0 180 72" class="ribbon-svg" aria-hidden="true">
          <g fill="${ink}" opacity="0.45">
            <path d="M26 20 l2 5 5 2 -5 2 -2 5 -2-5 -5-2 5-2z"/>
            <path d="M154 44 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6-4 -4-1.6 4-1.6z"/>
          </g>
          <text x="90" y="31" text-anchor="middle" fill="${subInk}" font-size="9.5" font-weight="700" letter-spacing="3">HAPPY</text>
          <text x="90" y="51" text-anchor="middle" fill="${ink}" font-size="16" font-weight="900" letter-spacing="1.8">NEW YEAR</text>
        </svg>`;
    }

    if (motif === 'gem-classic') {
      const stars = inkStyle === 'starlight'
        ? `<g fill="#FFFFFF" opacity="0.62">
             <circle cx="24" cy="18" r="1.4"/><circle cx="42" cy="54" r="1.2"/><circle cx="148" cy="16" r="1.6"/>
             <circle cx="160" cy="48" r="1.1"/><circle cx="88" cy="13" r="1.2"/><circle cx="122" cy="58" r="1.3"/>
             <path d="M34 32 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5-3.5 -3.5-1.5 3.5-1.5z"/>
             <path d="M148 34 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2-3 -3-1.2 3-1.2z"/>
           </g>`
        : '';
      return `
        <svg viewBox="0 0 180 72" class="ribbon-svg" aria-hidden="true">
          ${stars}
          <text x="90" y="47" text-anchor="middle" fill="${ink}"
                font-family="Georgia, 'Times New Roman', serif" font-size="29" font-weight="700" letter-spacing="4">G.E.M.</text>
        </svg>`;
    }

    if (motif === 'bday-combo') {
      return `
        <svg viewBox="0 0 180 72" class="ribbon-svg" aria-hidden="true">
          <g stroke="${ink}" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" transform="translate(26, 12)">
            <line x1="16" y1="6" x2="16" y2="12"/><line x1="24" y1="4" x2="24" y2="12"/><line x1="32" y1="6" x2="32" y2="12"/>
            <rect x="12" y="13" width="24" height="10" rx="2"/>
            <rect x="7" y="23" width="34" height="12" rx="2.5"/>
            <rect x="3" y="35" width="42" height="12" rx="3"/>
          </g>
          <text x="122" y="33" text-anchor="middle" fill="${ink}" font-family="'Brush Script MT', 'Segoe Script', Georgia, cursive" font-style="italic" font-size="14" font-weight="700">Happy</text>
          <text x="122" y="51" text-anchor="middle" fill="${ink}" font-family="'Brush Script MT', 'Segoe Script', Georgia, cursive" font-style="italic" font-size="15.5" font-weight="700">Birthday!</text>
        </svg>`;
    }

    if (motif === 'bday-text') {
      return `
        <svg viewBox="0 0 180 72" class="ribbon-svg" aria-hidden="true">
          <text x="90" y="34" text-anchor="middle" fill="${ink}" font-family="'Brush Script MT', 'Segoe Script', Georgia, cursive" font-style="italic" font-size="17" font-weight="700">Happy</text>
          <text x="90" y="54" text-anchor="middle" fill="${ink}" font-family="'Brush Script MT', 'Segoe Script', Georgia, cursive" font-style="italic" font-size="19" font-weight="700">Birthday!</text>
        </svg>`;
    }

    if (motif === 'bday-cake') {
      return `
        <svg viewBox="0 0 180 72" class="ribbon-svg" aria-hidden="true">
          <g stroke="${ink}" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" transform="translate(64, 9)">
            <path d="M16 4 C16 2 18 2 18 4 C18 6 16 6 16 4 Z" fill="${ink}"/>
            <path d="M26 2 C26 0 28 0 28 2 C28 4 26 4 26 2 Z" fill="${ink}"/>
            <path d="M36 4 C36 2 38 2 38 4 C38 6 36 6 36 4 Z" fill="${ink}"/>
            <line x1="17" y1="7" x2="17" y2="14"/><line x1="27" y1="5" x2="27" y2="14"/><line x1="37" y1="7" x2="37" y2="14"/>
            <rect x="13" y="14" width="28" height="11" rx="2.5"/>
            <rect x="7" y="25" width="40" height="13" rx="3"/>
            <rect x="2" y="38" width="50" height="14" rx="3.5"/>
            <path d="M13 19 q3.5 3 7 0 t7 0 t7 0 t7 0" stroke-width="1.2" opacity="0.7"/>
            <path d="M7 31 q5 3 10 0 t10 0 t10 0 t10 0" stroke-width="1.2" opacity="0.7"/>
          </g>
        </svg>`;
    }

    if (motif === 'show-182') {
      return `
        <svg viewBox="0 0 180 72" class="ribbon-svg" aria-hidden="true">
          <text x="90" y="22" text-anchor="middle" fill="${subInk}" font-size="8.5" font-weight="700" letter-spacing="2.8">I AM GLORIA</text>
          <text x="90" y="47" text-anchor="middle" fill="${ink}" font-size="22" font-weight="900" letter-spacing="1.2">182<tspan font-size="11" dy="-7">nd</tspan></text>
          <text x="90" y="61" text-anchor="middle" fill="${subInk}" font-size="8.5" font-weight="700" letter-spacing="3">FINAL SHOW</text>
        </svg>`;
    }

    if (motif === 'show-100') {
      return `
        <svg viewBox="0 0 180 72" class="ribbon-svg" aria-hidden="true">
          <g stroke="${ink}" stroke-linecap="round" opacity="0.45" stroke-width="1.2">
            <line x1="30" y1="22" x2="30" y2="14"/><line x1="30" y1="22" x2="37" y2="18"/>
            <line x1="30" y1="22" x2="37" y2="27"/><line x1="30" y1="22" x2="23" y2="18"/>
            <line x1="30" y1="22" x2="23" y2="27"/><line x1="30" y1="22" x2="30" y2="30"/>
            <line x1="150" y1="48" x2="150" y2="40"/><line x1="150" y1="48" x2="157" y2="44"/>
            <line x1="150" y1="48" x2="157" y2="52"/><line x1="150" y1="48" x2="143" y2="44"/>
            <line x1="150" y1="48" x2="143" y2="52"/><line x1="150" y1="48" x2="150" y2="56"/>
          </g>
          <text x="90" y="23" text-anchor="middle" fill="${subInk}" font-size="8.5" font-weight="700" letter-spacing="2.6">I AM GLORIA</text>
          <text x="90" y="50" text-anchor="middle" fill="${ink}" font-size="24" font-weight="900" letter-spacing="1.5">100<tspan font-size="11" dy="-8">TH</tspan></text>
        </svg>`;
    }

    if (motif === 'gloria-rays') {
      return `
        <svg viewBox="0 0 180 72" class="ribbon-svg" aria-hidden="true">
          <g stroke="${ink}" stroke-linecap="round" opacity="0.45" stroke-width="1.2">
            <line x1="90" y1="6" x2="90" y2="12"/><line x1="72" y1="9" x2="76" y2="15"/>
            <line x1="108" y1="9" x2="104" y2="15"/><line x1="30" y1="38" x2="40" y2="38"/>
            <line x1="140" y1="38" x2="150" y2="38"/>
          </g>
          <path d="M77 27 L80 18 L85 23 L90 15 L95 23 L100 18 L103 27 Z" fill="none" stroke="${ink}" stroke-width="1.7" stroke-linejoin="round"/>
          <text x="90" y="48" text-anchor="middle" fill="${ink}" font-size="14.5" font-weight="900" letter-spacing="2.4">I AM GLORIA</text>
          <line x1="56" y1="55" x2="124" y2="55" stroke="${ink}" stroke-opacity="0.38" stroke-width="1"/>
        </svg>`;
    }

    // 自定义彩带默认视觉
    const title = escapeXml(item.name || 'CUSTOM');
    const sub = escapeXml(item.enName || 'I AM GLORIA');
    return `
      <svg viewBox="0 0 180 72" class="ribbon-svg" aria-hidden="true">
        <text x="90" y="28" text-anchor="middle" fill="${subInk}" font-size="8" font-weight="700" letter-spacing="2.2">${sub.slice(0, 22)}</text>
        <text x="90" y="49" text-anchor="middle" fill="${ink}" font-size="13.5" font-weight="800" letter-spacing="1">${title.slice(0, 14)}</text>
      </svg>`;
  }

  global.GLORIA_DATA = {
    COLOR_META,
    COLOR_ORDER,
    SOURCE_PRESETS,
    PATTERN_GROUPS,
    INITIAL_CONFETTI,
    renderRibbonArtwork,
  };
})(window);
