/* =====================================================================
   劇情文本、關卡設定、規則說明：想改台詞只要改這個檔案。

   每一句台詞的格式：
     who   說話的人（對應下面的 CHARACTERS）
     text  台詞內容
     cast  （可省略）從這句開始，畫面 [左邊, 右邊] 站誰，null 代表沒有人
     bg    （可省略）從這句開始換背景
     fx    （可省略）特效：foxfall 狐狸掉下來 / shake 震動 / phone 電話鈴 / dark 變暗
   ===================================================================== */
const CHARACTERS = {
  hero:       { name: '你',     color: '#C8110E' },
  fox:        { name: '狐狸',   color: '#E08A2E' },
  foxEvil:    { name: '狐狸？', color: '#8B4FC0' },
  humanities: { name: '文教授', color: '#B4552D' },
  science:    { name: '科學者', color: '#3E8FB8' },
  art:        { name: '藝老師', color: '#D9508A' },
  technology: { name: '科老闆', color: '#4A6FA5' },
  crook:      { name: '犯人',   color: '#555555' },
  narrator:   { name: '',       color: '#5B7A3A' }
};

const SUBJECTS = {
  humanities: {
    field: '人文', region: '人文雨林', master: '文教授', color: '#C9622F', bg: 'jungle',
    treasure: '千言之書', skill: '言靈迴響', skillDesc: '造成傷害，並讓狐狸下次攻擊減半',
    interest: '你喜歡探究人的故事、語言和想法。可以多接觸歷史、文學、哲學、語言或人類學。'
  },
  science: {
    field: '科學', region: '科學冰川', master: '科學者', color: '#4FA3CC', bg: 'ice',
    treasure: '永凍冰晶', skill: '極寒定律', skillDesc: '造成最高的傷害',
    interest: '你喜歡問「為什麼」，想知道世界怎麼運作。可以多接觸天文、生物、物理、化學或科學實驗。'
  },
  art: {
    field: '藝術', region: '藝術花海', master: '藝老師', color: '#E56BA0', bg: 'flower',
    treasure: '七彩調色盤', skill: '花語療癒', skillDesc: '造成傷害，並恢復自己的血量',
    interest: '你對美和感受特別敏銳。可以多接觸繪畫、音樂、設計、電影或表演藝術。'
  },
  technology: {
    field: '科技', region: '科技之都', master: '科老闆', color: '#4A6FA5', bg: 'city',
    treasure: '智慧齒輪', skill: '電光連擊', skillDesc: '連續攻擊三次',
    interest: '你喜歡動手解決問題、了解工具背後的原理。可以多接觸程式設計、機器人、電子或產品設計。'
  }
};
const SUBJECT_IDS = Object.keys(SUBJECTS);

const STORY = {
  // ---------------------------------------------------------- 劇情 1
  intro: [
    { who: 'narrator', text: '初心草原上，住著一個趕羊的孩子。', bg: 'day', cast: ['hero', null] },
    { who: 'narrator', text: '沒怎麼上過學，卻最喜歡在大樹下看書，什麼書都看。' },
    { who: 'hero', text: '今天的羊都很乖。好，繼續看昨天那本吧……' },
    { who: 'hero', text: '嗯？天上那個是……鳥？還是流星？' },
    { who: 'fox', text: '讓開讓開讓開——！！', cast: ['hero', 'fox'], fx: 'foxfall' },
    { who: 'hero', text: '好痛！……狐狸？狐狸怎麼會從天上掉下來？' },
    { who: 'fox', text: '咳咳。別在意那種小事。我等你很久了，被選中的人！' },
    { who: 'hero', text: '我？可是我只是個趕羊的，連學校都沒去過幾天。' },
    { who: 'fox', text: '但是你什麼書都看，對吧？你的好奇心，就是最厲害的才能。' },
    { who: 'fox', text: '這個世界快要有大麻煩了。只有集齊四件寶物，才能拯救它！' },
    { who: 'fox', text: '寶物分別在人文雨林、科學冰川、藝術花海，還有科技之都，由四位大師守護著。' },
    { who: 'hero', text: '要挑戰大師啊……聽起來好難，不過，也好有趣。' },
    { who: 'fox', text: '放心，有我陪著你！不知道該怎麼辦的時候，就按右上角的「提示」叫我。' },
    { who: 'hero', text: '好！羊群們，看好家，我去去就回！' }
  ],

  // ---------------------------------------------------------- 四位大師
  before: {
    humanities: [
      { who: 'humanities', text: '哎呀呀，我的手稿！一整疊都被那群猴子搶走了！', cast: ['hero', 'humanities'] },
      { who: 'hero', text: '文教授您好，我是來挑戰您，想得到寶物的。' },
      { who: 'humanities', text: '寶物？嗯……那得看你有沒有資格。這樣吧，你先幫我把手稿接回來。' },
      { who: 'humanities', text: '接到之後，我會考考你上面的內容。知識可不是撿起來就算你的喔。' },
      { who: 'fox', text: '看我的！我跑得可快了，你來指揮我！', cast: ['fox', 'humanities'] }
    ],
    science: [
      { who: 'science', text: '哈、哈啾！你來得正好，我的研究資料被企鵝們叼走了！', cast: ['hero', 'science'] },
      { who: 'hero', text: '企鵝要研究資料做什麼？' },
      { who: 'science', text: '好問題！我也想知道，但是牠們一直躲進冰洞裡，不讓我觀察。' },
      { who: 'fox', text: '這些頑皮的傢伙！看我用軟綿綿的槌子，把資料敲回來！', cast: ['fox', 'science'] },
      { who: 'science', text: '太好了。拿回資料後，我再看看你懂不懂得思考「為什麼」。' }
    ],
    art: [
      { who: 'art', text: '啊……我養的蝴蝶全都飛走了。不過，飛起來的樣子也好美……', cast: ['hero', 'art'] },
      { who: 'hero', text: '藝老師，您不去追嗎？' },
      { who: 'art', text: '我一看到美麗的風景，就會停下來發呆，根本追不上呀。你願意幫我嗎？' },
      { who: 'art', text: '我會跟在你後面。要是看到什麼有感而發，就問問你的想法。' },
      { who: 'fox', text: '小心老鷹和帶刺的灌木叢！衝吧！', cast: ['fox', 'art'] }
    ],
    technology: [
      { who: 'technology', text: '呼……難得的午休。嗯？你找得到這裡，觀察力不錯嘛。', cast: ['hero', 'technology'] },
      { who: 'hero', text: '科老闆您好，我是來——' },
      { who: 'technology', text: '等等，我接個電話。……什麼？！公司的機密文件被偷了？', fx: 'phone' },
      { who: 'technology', text: '犯人往辦公大樓的樓頂逃了！快，跟我來！', fx: 'shake' },
      { who: 'narrator', text: '你們一路衝上頂樓，犯人已經背著噴射背包飛走了。樓頂停著一架直升機。', bg: 'city' },
      { who: 'technology', text: '我、我有懼高症……直升機就交給你開了！報警之後，撐到警察趕來就行！' },
      { who: 'hero', text: '咦？我只趕過羊欸！' },
      { who: 'fox', text: '差不多啦！抓緊囉！', cast: ['fox', 'technology'] }
    ]
  },
  after: {
    humanities: [
      { who: 'humanities', text: '精彩！你不只接住了紙，也接住了紙上的故事。', cast: ['hero', 'humanities'] },
      { who: 'humanities', text: '這本「千言之書」就交給你了。我再教你一招「言靈迴響」：話語的力量，能動搖人心。' },
      { who: 'hero', text: '謝謝教授！我會好好記住的。' }
    ],
    science: [
      { who: 'science', text: '資料全都回來了！原來企鵝是拿去當滑冰的墊子，這個發現太棒了！', cast: ['hero', 'science'] },
      { who: 'science', text: '「永凍冰晶」送給你。還有這招「極寒定律」，記得，先觀察、再出手。' },
      { who: 'hero', text: '先觀察、再出手……我記住了！' }
    ],
    art: [
      { who: 'art', text: '牠們都回來了……謝謝你。你奔跑的樣子，也像一幅畫呢。', cast: ['hero', 'art'] },
      { who: 'art', text: '請收下「七彩調色盤」。這招「花語療癒」，能在你受傷的時候安慰你。' },
      { who: 'hero', text: '謝謝老師，我以後也會多停下來看看風景。' }
    ],
    technology: [
      { who: 'technology', text: '警察抓到人了！多虧了你，公司的機密保住了。', cast: ['hero', 'technology'] },
      { who: 'technology', text: '說好的，「智慧齒輪」歸你。再送你一招「電光連擊」，效率就是一切！' },
      { who: 'hero', text: '謝謝科老闆！下次……還是別叫我開直升機了。' }
    ]
  },
  again: {
    humanities: [{ who: 'humanities', text: '又見面啦！想再翻翻其他的故事嗎？', cast: ['hero', 'humanities'] }],
    science:    [{ who: 'science', text: '企鵝們又在蠢蠢欲動了，要再實驗一次嗎？', cast: ['hero', 'science'] }],
    art:        [{ who: 'art', text: '蝴蝶們說想再和你玩一次呢。', cast: ['hero', 'art'] }],
    technology: [{ who: 'technology', text: '午休還沒結束。要不要再飛一趟？我在地面幫你加油。', cast: ['hero', 'technology'] }]
  },

  allClear: [
    { who: 'fox', text: '四件寶物都到手了！太厲害了，你果然是被選中的人。', cast: ['hero', 'fox'], bg: 'day' },
    { who: 'fox', text: '那麼……我們回初心草原吧。我在大樹下等你，告訴你拯救世界的方法。' }
  ],

  // ---------------------------------------------------------- 最終戰
  finale: [
    { who: 'hero', text: '狐狸，我回來了。四件寶物都在這裡，接下來要怎麼做？', cast: ['hero', 'fox'], bg: 'dusk' },
    { who: 'fox', text: '把它們放在我面前就好。對，就是這樣……' },
    { who: 'fox', text: '……終於。等了一千年，終於等到這一天了。' },
    { who: 'foxEvil', text: '哈哈哈哈！謝謝你，天真的孩子！', cast: ['hero', 'foxEvil'], fx: 'dark' },
    { who: 'hero', text: '狐狸……你怎麼了？' },
    { who: 'foxEvil', text: '一千年前，我被人類殺害，靈魂被困在這片草原上。' },
    { who: 'foxEvil', text: '我看著你們蓋起城市、寫下歷史、歌頌美好，彷彿什麼事都沒發生過。你知道我有多不甘心嗎？' },
    { who: 'foxEvil', text: '我好不容易修練出實體，現在又吸收了四件寶物。這個世界，就由我來終結！', fx: 'shake' },
    { who: 'hero', text: '寶物被搶走了……可是，大師們教我的東西，還在我腦袋裡。' },
    { who: 'hero', text: '知識是搶不走的！我一定會阻止你！' }
  ],
  happy: [
    { who: 'foxEvil', text: '怎麼可能……我明明已經拿走了所有的力量……', cast: ['hero', 'foxEvil'], bg: 'dusk', fx: 'shake' },
    { who: 'hero', text: '你帶我走過的那些地方，才是我的力量。', cast: ['hero', 'fox'] },
    { who: 'fox', text: '……是我帶你去的啊。哈，真是搬石頭砸自己的腳。' },
    { who: 'hero', text: '你受過的傷是真的。我會把你的故事寫下來，不會再讓它被忘記。' },
    { who: 'fox', text: '一千年來，第一次有人這麼說。……謝謝你。' },
    { who: 'narrator', text: '光芒散去，四件寶物回到大師們身邊，草原又迎來了早晨。', bg: 'tree', cast: ['hero', null] },
    { who: 'narrator', text: '從此以後，大樹下看書的孩子身邊，偶爾會多出一團毛茸茸的影子。', cast: ['hero', 'fox'] }
  ],
  bad: [
    { who: 'foxEvil', text: '結束了。帶著你的好奇心，一起消失吧。', cast: [null, 'foxEvil'], bg: 'dusk', fx: 'dark' },
    { who: 'narrator', text: '黑暗蓋過了草原，雨林、冰川、花海和城市，一個接一個熄滅了燈火。' },
    { who: 'narrator', text: '……但是，你還記得大師們說過的話。也許，還能再試一次。', cast: ['hero', null] }
  ]
};

/* 小遊戲規則說明頁 */
const RULES = {
  humanities: {
    title: '搶救手稿大作戰',
    goal: '接住 5 張手稿就會出現一題，答對 3 題過關！',
    items: ['控制狐狸左右移動，接住掉下來的紙', '小心猴子丟的爛香蕉皮，碰到會扣一顆心', '三顆心扣完就挑戰失敗'],
    keys: '電腦：← → 或 A D，也可以移動滑鼠', touch: '手機、平板：手指在畫面上左右滑動'
  },
  science: {
    title: '頑皮企鵝敲敲樂',
    goal: '敲到 5 次企鵝就會出現一題，答對 3 題過關！',
    items: ['企鵝會從 7 個冰洞隨機冒出來，快敲牠', '企鵝會越來越快', '每逃走 6 隻企鵝扣一顆心，三顆心扣完就挑戰失敗'],
    keys: '電腦：用滑鼠點冰洞，或按數字鍵 1 到 7', touch: '手機、平板：直接點冰洞'
  },
  art: {
    title: '花海追蝶記',
    goal: '抓到 15 隻蝴蝶就過關！',
    items: ['跳起來抓高處的蝴蝶，或跳過尖刺灌木叢', '蹲下來躲開中間飛來的老鷹', '每 10 秒藝老師會出一題，答對多送一隻蝴蝶', '撞到老鷹或灌木會扣一顆心，三顆心扣完就挑戰失敗'],
    keys: '電腦：↑ 或空白鍵跳起，↓ 蹲下（可按住）', touch: '手機、平板：按畫面下方的「跳」和「蹲」'
  },
  technology: {
    title: '空中追擊戰',
    goal: '撐過犯人的 3 輪攻擊，警察就會趕到！',
    items: ['移動直升機，躲開犯人丟的炸彈', '接住掉落的機密文件會出現一題', '答對後可以發射子彈一段時間：能打掉炸彈，打中犯人還能讓這輪攻擊提早結束', '只有直升機中央的亮點碰到炸彈才算被擊中，三顆心扣完就挑戰失敗'],
    keys: '電腦：方向鍵或 W A S D，也可以移動滑鼠', touch: '手機、平板：手指在畫面任意處拖曳'
  }
};
