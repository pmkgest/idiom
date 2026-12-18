/* =====================================================
 *  成語接接樂 —— p5.js 小遊戲
 *  玩法：畫面落下三個候選字，移動籃子接住「正確」的那一個。
 *  操作：滑鼠移動 / 觸控拖曳 / 鍵盤 ← → (或 A D)；Enter、空白鍵或點擊畫面開始。
 * ===================================================== */

// ==================== 可調整的參數（集中在最上方）====================
const GAME_TIME      = 60;      // 遊戲總時間（秒）
const MAX_LIVES      = 3;       // 生命（愛心）數量
const SCORE_CORRECT  = 10;      // 接對一題的得分
const FALL_SPEED_START = 130;   // 初始下落速度（像素/秒）
const FALL_SPEED_STEP  = 6;     // 每接對一題，下落速度增加多少
const FALL_SPEED_MAX   = 280;   // 下落速度上限
const PADDLE_W       = 170;     // 籃子寬度
const PADDLE_H       = 30;      // 籃子高度
const PADDLE_SPEED   = 650;     // 鍵盤移動籃子的速度（像素/秒）
const CARD_R         = 48;      // 候選字圓形卡片的半徑
const FEEDBACK_MS    = 2600;    // 解析文字顯示的時間（毫秒）
const RESTART_LOCK_MS = 600;    // 結束後鎖住輸入的時間，避免誤觸立刻重玩
const FONT_NAME      = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif'; // 繁體中文字型

// ---- 手掌體感（webcam）設定 ----
const USE_CAMERA     = true;    // 是否啟用鏡頭手掌控制（false 則只用滑鼠 / 鍵盤 / 觸控）
const ML5_URL        = 'https://unpkg.com/ml5@1.5.1/dist/ml5.min.js';  // 手部偵測模型庫（網路版：從 CDN 載入，執行時由程式自動載入）
const HAND_SMOOTH    = 0.3;     // 籃子追手掌的平滑程度（0~1，越大越跟手但越抖）
const HAND_RANGE_MIN = 0.15;    // 鏡頭畫面中，手掌在此比例以左視為最左邊
const HAND_RANGE_MAX = 0.85;    // 鏡頭畫面中，手掌在此比例以右視為最右邊
const HAND_LOST_MS   = 400;     // 超過這段時間沒看到手掌，就把控制權還給滑鼠 / 鍵盤
const PREVIEW_W      = 160;     // 鏡頭預覽小視窗寬度
const PREVIEW_H      = 120;     // 鏡頭預覽小視窗高度

// 邏輯畫布大小（實際畫布會依視窗等比例縮放）
const BASE_W = 800;
const BASE_H = 600;

// 各區域的垂直位置
const PADDLE_Y   = 505;   // 籃子頂端的 y 座標
const QUESTION_Y = 130;   // 題目文字的 y 座標
const FEEDBACK_Y = 575;   // 解析文字的 y 座標

// 評語門檻：{ 分數下限, 評語 }，由高到低排列
const GRADES = [
  { min: 100, text: '成語大師！您真是博學多聞！' },
  { min: 70,  text: '表現優異，成語功力深厚！' },
  { min: 40,  text: '還不錯，再接再厲會更好！' },
  { min: 10,  text: '已經入門了，多練習就會進步！' },
  { min: 0,   text: '別灰心，多看看成語故事吧！' }
];

// ==================== 題庫 ====================
// q：含「＿」的成語；ans：正解；wrong：兩個干擾字；note：接對後顯示的解析
const QUESTIONS = [
  { q: '一＿莫展',   ans: '籌', wrong: ['愁', '酬'], note: '「籌」指計策，形容一點辦法也想不出來。' },
  { q: '迫不及＿',   ans: '待', wrong: ['侍', '特'], note: '急得連等待都來不及，形容非常急切。' },
  { q: '世外桃＿',   ans: '源', wrong: ['原', '園'], note: '出自〈桃花源記〉，比喻與世隔絕的理想樂土。' },
  { q: '自暴自＿',   ans: '棄', wrong: ['氣', '器'], note: '自甘墮落，不求上進。' },
  { q: '畫蛇添＿',   ans: '足', wrong: ['促', '捉'], note: '多此一舉，反而弄巧成拙。' },
  { q: '再接再＿',   ans: '厲', wrong: ['勵', '礪'], note: '「厲」是奮勉，指一次比一次更努力。' },
  { q: '不脛而＿',   ans: '走', wrong: ['跑', '飛'], note: '沒有腿也能傳開，形容消息傳得很快。' },
  { q: '好高騖＿',   ans: '遠', wrong: ['高', '大'], note: '「騖」是追求，指不切實際地追求過高的目標。' },
  { q: '如魚得＿',   ans: '水', wrong: ['海', '魚'], note: '比喻得到適合自己的環境，十分愜意。' },
  { q: '鍥而不＿',   ans: '捨', wrong: ['舍', '設'], note: '刻東西不中途放棄，比喻有恆心。' },
  { q: '按部就＿',   ans: '班', wrong: ['斑', '般'], note: '依照步驟次序做事。' },
  { q: '莫名其＿',   ans: '妙', wrong: ['秒', '炒'], note: '說不出其中的道理，形容事情奇怪難解。' },
  { q: '胸有成＿', ans: '竹', wrong: ['足', '柱'], note: '比喻做事之前心中已有完整的盤算。' },
  { q: '守株待＿', ans: '兔', wrong: ['免', '冤'], note: '比喻不主動努力，只想僥倖得到成果。' },
  { q: '亡羊補＿', ans: '牢', wrong: ['勞', '澇'], note: '羊跑掉後才修補羊圈，比喻出了問題後及時補救仍可避免更大損失。' },
  { q: '對牛彈＿', ans: '琴', wrong: ['今', '禽'], note: '比喻對不懂的人講道理，白費力氣。' },
  { q: '掩耳盜＿', ans: '鈴', wrong: ['零', '玲'], note: '捂住自己的耳朵偷鈴，比喻自欺欺人。' },
  { q: '半途而＿', ans: '廢', wrong: ['費', '肺'], note: '做事做到一半就放棄。' },
  { q: '見異思＿', ans: '遷', wrong: ['千', '牽'], note: '看到別的就想改變心意，形容意志不堅定。' },
  { q: '一鳴驚＿', ans: '人', wrong: ['仁', '任'], note: '平時沉默，一出手就讓人大吃一驚。' },
  { q: '水到渠＿', ans: '成', wrong: ['城', '誠'], note: '條件成熟，事情自然成功。' },
  { q: '欲速則不＿', ans: '達', wrong: ['答', '搭'], note: '太急著求快，反而達不到目的。' },
  { q: '脫穎而＿', ans: '出', wrong: ['初', '除'], note: '才能全部顯露，從眾人中突出。' },
  { q: '專心致＿', ans: '志', wrong: ['至', '治'], note: '心思專一，全力以赴。' },
  { q: '集思廣＿', ans: '益', wrong: ['義', '意'], note: '集合眾人的智慧，擴大成效。' },
  { q: '持之以＿', ans: '恆', wrong: ['衡', '橫'], note: '長久堅持下去。' },
  { q: '刻舟求＿', ans: '劍', wrong: ['箭', '檢'], note: '比喻不知變通，固執守舊。' },
  { q: '井底之＿', ans: '蛙', wrong: ['娃', '哇'], note: '比喻見識狹小的人。' },
  { q: '紙上談＿', ans: '兵', wrong: ['冰', '丘'], note: '只會空談理論，不能解決實際問題。' },
  { q: '破釜沉＿', ans: '舟', wrong: ['州', '洲'], note: '下定決心不留退路，拚死一戰。' }
];

// ==================== 遊戲狀態變數 ====================
let state = 'start';        // 'start' 開始畫面 / 'play' 遊戲中 / 'over' 結束
let scaleF = 1;             // 縮放比例
let offX = 0, offY = 0;     // 畫布置中的偏移量
let paddleX = BASE_W / 2;   // 籃子中心 x（邏輯座標）
let score = 0;
let lives = MAX_LIVES;
let timeLeft = GAME_TIME;   // 剩餘時間（秒）
let fallSpeed = FALL_SPEED_START;
let cards = [];             // 目前落下的候選字
let current = null;         // 目前的題目
let deck = [];              // 洗牌後的題目順序
let feedback = '';          // 解析 / 提示文字
let feedbackColor = '#2e7d32';
let feedbackUntil = 0;      // 解析顯示到什麼時間（millis）
let overAt = 0;             // 進入結束畫面的時間
let bestScore = 0;          // 本次瀏覽中的最高分
let shake = 0;              // 接錯時的畫面震動量

// 手掌體感相關
let video = null;           // webcam 影像
let handPose = null;        // ml5 手部偵測模型
let camStatus = 'off';      // 'off' 未啟用 / 'loading' 啟動中 / 'ready' 已有偵測結果 / 'fail' 載入失敗
let handNormX = 0.5;        // 手掌在鏡頭畫面中的位置（0~1，未鏡像）
let handNormY = 0.5;
let handSeenAt = -99999;    // 最後一次看到手掌的時間（millis）

// ==================== p5.js 主要流程 ====================
function setup() {
  createCanvas(windowWidth, windowHeight);
  textFont(FONT_NAME);
  textWrap(CHAR);   // 中文沒有空格，改為逐字換行，長解析才不會超出畫面
  textAlign(CENTER, CENTER);
  computeScale();
  if (USE_CAMERA) loadHandTracking();
}

// ==================== 手掌體感 ====================
// 動態載入 ml5.js（手部偵測），載入完成後啟動鏡頭
function loadHandTracking() {
  camStatus = 'loading';
  const s = document.createElement('script');
  s.src = ML5_URL;
  s.onload = startCamera;
  s.onerror = () => { camStatus = 'fail'; };
  document.head.appendChild(s);
}

// 開啟 webcam 並開始持續偵測手掌
function startCamera() {
  try {
    video = createCapture(VIDEO);
    video.size(320, 240);
    video.hide();                                   // 隱藏原生 video 元素，改由畫布繪製預覽
    handPose = ml5.handPose({ maxHands: 1, flipped: false }, () => {   // 網路版：使用 ml5 預設的線上模型
      handPose.detectStart(video, gotHands);        // 模型就緒後，持續偵測影像
    });
  } catch (e) {
    camStatus = 'fail';
  }
}

// 每次偵測完成的回呼：取手掌中心（手腕 + 四指根部的平均）
function gotHands(results) {
  camStatus = 'ready';
  if (results.length === 0) return;
  const kp = results[0].keypoints;
  const idx = [0, 5, 9, 13, 17];                    // 手腕與各指根部的關鍵點編號
  let sx = 0, sy = 0;
  for (let i of idx) { sx += kp[i].x; sy += kp[i].y; }
  handNormX = sx / idx.length / video.width;
  handNormY = sy / idx.length / video.height;
  handSeenAt = millis();
}

// 目前是否正在偵測到手掌
function handActive() {
  return millis() - handSeenAt < HAND_LOST_MS;
}

// 在右上角畫鏡像的鏡頭預覽與手掌標記
function drawCameraPreview() {
  if (!video || camStatus !== 'ready') return;
  const px = BASE_W - PREVIEW_W - 10, py = 72;
  push();
  translate(px + PREVIEW_W, py);
  scale(-1, 1);                                     // 左右鏡像，操作起來像照鏡子
  tint(255, 170);
  image(video, 0, 0, PREVIEW_W, PREVIEW_H);
  noTint();
  if (handActive()) {
    fill(255, 80, 120);
    noStroke();
    circle(handNormX * PREVIEW_W, handNormY * PREVIEW_H, 18);
  }
  pop();
  noFill();
  stroke(255, 200);
  strokeWeight(2);
  rect(px, py, PREVIEW_W, PREVIEW_H);
  noStroke();
}

// 視窗大小改變時，重新調整畫布
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  computeScale();
}

// 計算等比例縮放與置中偏移
function computeScale() {
  scaleF = min(width / BASE_W, height / BASE_H);
  offX = (width - BASE_W * scaleF) / 2;
  offY = (height - BASE_H * scaleF) / 2;
}

function draw() {
  background(30, 34, 54);
  const dt = min(deltaTime, 50) / 1000;   // 單幀時間（秒），設上限避免切換分頁後瞬移

  // 以下所有繪圖使用邏輯座標 (800x600)
  push();
  translate(offX, offY);
  scale(scaleF);

  // 遊戲區底色與裁切，避免內容超出邏輯畫布
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(0, 0, BASE_W, BASE_H);
  drawingContext.clip();

  // 接錯時的震動效果
  if (shake > 0) {
    translate(random(-shake, shake), random(-shake, shake));
    shake = max(0, shake - 60 * dt);
  }

  fill(42, 48, 76);
  noStroke();
  rect(0, 0, BASE_W, BASE_H);

  if (state === 'start') {
    drawStartScreen();
  } else if (state === 'play') {
    updateGame(dt);
    drawGame();
  } else {
    drawGame();
    drawOverScreen();
  }
  if (state !== 'over') drawCameraPreview();

  drawingContext.restore();
  pop();
}

// ==================== 遊戲邏輯 ====================
// 開始（或重新開始）一局遊戲
function startGame() {
  state = 'play';
  score = 0;
  lives = MAX_LIVES;
  timeLeft = GAME_TIME;
  fallSpeed = FALL_SPEED_START;
  feedback = '';
  feedbackUntil = 0;
  paddleX = BASE_W / 2;
  deck = [];
  nextQuestion();
}

// 抽出下一題並產生三張候選字卡片
function nextQuestion() {
  // 題庫用完就重新洗牌，確保每輪題目不重複
  if (deck.length === 0) deck = shuffle(QUESTIONS.slice());
  current = deck.pop();

  // 三個候選字（一個正解、兩個干擾）隨機分配到三條跑道
  const letters = shuffle([current.ans, current.wrong[0], current.wrong[1]]);
  const lanes = [BASE_W * 0.2, BASE_W * 0.5, BASE_W * 0.8];
  cards = [];
  for (let i = 0; i < 3; i++) {
    cards.push({
      ch: letters[i],
      x: lanes[i] + random(-30, 30),
      y: -CARD_R - i * 0,           // 三張同時從上方落下
      correct: letters[i] === current.ans
    });
  }
}

// 每一幀更新遊戲狀態
function updateGame(dt) {
  // 倒數計時
  timeLeft -= dt;
  if (timeLeft <= 0) {
    timeLeft = 0;
    endGame();
    return;
  }

  // 手掌控制：把鏡像後的手掌位置對應到畫面寬度，並平滑追隨
  if (handActive()) {
    const mirrored = 1 - handNormX;
    const target = map(mirrored, HAND_RANGE_MIN, HAND_RANGE_MAX, PADDLE_W / 2, BASE_W - PADDLE_W / 2, true);
    paddleX = lerp(paddleX, target, HAND_SMOOTH);
  }

  // 鍵盤控制籃子（← → 或 A D）
  if (keyIsDown(LEFT_ARROW) || keyIsDown(65)) paddleX -= PADDLE_SPEED * dt;
  if (keyIsDown(RIGHT_ARROW) || keyIsDown(68)) paddleX += PADDLE_SPEED * dt;
  paddleX = constrain(paddleX, PADDLE_W / 2, BASE_W - PADDLE_W / 2);

  // 卡片下落並偵測碰撞
  for (let c of cards) c.y += fallSpeed * dt;

  for (let c of cards) {
    const touchY = c.y + CARD_R >= PADDLE_Y && c.y - CARD_R <= PADDLE_Y + PADDLE_H;
    const touchX = abs(c.x - paddleX) <= PADDLE_W / 2 + CARD_R * 0.5;
    if (touchY && touchX) {
      if (c.correct) onCorrect();
      else onWrong(c);
      return;   // 本題已結算，離開迴圈
    }
  }

  // 所有卡片都掉出畫面 → 視為沒接到（不扣心），換下一題
  if (cards.every(c => c.y - CARD_R > BASE_H)) {
    showFeedback('沒接到！答案是「' + current.ans + '」。' + current.note, '#ffb74d');
    nextQuestion();
  }
}

// 接對：加分、加速、顯示解析、換下一題
function onCorrect() {
  score += SCORE_CORRECT;
  fallSpeed = min(FALL_SPEED_MAX, fallSpeed + FALL_SPEED_STEP);
  showFeedback('答對了！' + current.q.replace('＿', current.ans) + '：' + current.note, '#81c784');
  nextQuestion();
}

// 接錯：扣一顆心，並告知正解
function onWrong(c) {
  lives--;
  shake = 8;
  showFeedback('接錯了「' + c.ch + '」，正解是「' + current.ans + '」。' + current.note, '#ef9a9a');
  if (lives <= 0) {
    endGame();
    return;
  }
  nextQuestion();
}

// 設定解析文字與顯示時間
function showFeedback(msg, col) {
  feedback = msg;
  feedbackColor = col;
  feedbackUntil = millis() + FEEDBACK_MS;
}

// 結束遊戲
function endGame() {
  state = 'over';
  overAt = millis();
  bestScore = max(bestScore, score);
}

// ==================== 繪圖 ====================
// 開始畫面
function drawStartScreen() {
  fill(255, 215, 64);
  textSize(72);
  text('成語接接樂', BASE_W / 2, 150);

  fill(255);
  textSize(32);
  text('移動籃子，接住能讓成語完整的正確字！', BASE_W / 2, 250);
  textSize(28);
  fill(200, 215, 255);
  text('接對 +' + SCORE_CORRECT + ' 分　接錯 -1 顆心（共 ' + MAX_LIVES + ' 顆）', BASE_W / 2, 310);
  text('限時 ' + GAME_TIME + ' 秒', BASE_W / 2, 355);
  textSize(24);
  text('手掌左右移動　（備用：滑鼠 / 觸控 / 鍵盤 ← →）', BASE_W / 2, 410);

  // 鏡頭狀態提示
  textSize(22);
  if (camStatus === 'loading')   { fill(255, 213, 79);  text('鏡頭啟動中…請按「允許」使用鏡頭', BASE_W / 2, 447); }
  else if (camStatus === 'fail') { fill(239, 154, 154); text('無法使用鏡頭，請改用滑鼠或鍵盤', BASE_W / 2, 447); }
  else if (camStatus === 'ready'){
    if (handActive()) { fill(129, 199, 132); text('已偵測到手掌，可以開始了！', BASE_W / 2, 447); }
    else              { fill(255, 213, 79);  text('請把手掌伸到鏡頭前', BASE_W / 2, 447); }
  }
  fill(200, 215, 255);

  drawButton('開始遊戲', BASE_W / 2, 500);
  if (bestScore > 0) {
    fill(255, 215, 64);
    textSize(24);
    text('目前最高分：' + bestScore, BASE_W / 2, 570);
  }
}

// 遊戲畫面（遊戲中與結束時都會畫）
function drawGame() {
  drawHud();

  // 題目：含空格的成語
  fill(255);
  textSize(76);
  text(current ? current.q : '', BASE_W / 2, QUESTION_Y);
  fill(180, 195, 235);
  textSize(24);
  text('接住正確的字', BASE_W / 2, QUESTION_Y + 60);

  // 候選字卡片
  for (let c of cards) {
    fill(255, 244, 214);
    stroke(255, 183, 77);
    strokeWeight(4);
    circle(c.x, c.y, CARD_R * 2);
    noStroke();
    fill(60, 40, 20);
    textSize(60);
    text(c.ch, c.x, c.y + 4);
  }

  // 籃子
  fill(77, 182, 172);
  stroke(224, 255, 250);
  strokeWeight(3);
  rect(paddleX - PADDLE_W / 2, PADDLE_Y, PADDLE_W, PADDLE_H, 10);
  noStroke();

  // 解析 / 提示文字
  if (millis() < feedbackUntil) {
    fill(feedbackColor);
    textSize(24);
    text(feedback, 10, FEEDBACK_Y - 35, BASE_W - 20, 60);   // 文字框左上角為 (10, y)，寬 780，可容納兩行並置中
  }
}

// 計分板、計時、愛心
function drawHud() {
  fill(20, 24, 40);
  rect(0, 0, BASE_W, 64);

  // 分數（左）
  fill(255, 215, 64);
  textAlign(LEFT, CENTER);
  textSize(34);
  text('分數 ' + score, 20, 34);

  // 時間（中），剩 10 秒內變紅
  textAlign(CENTER, CENTER);
  fill(timeLeft <= 10 ? color(255, 110, 110) : color(255));
  textSize(38);
  text('時間 ' + ceil(timeLeft), BASE_W / 2, 34);

  // 愛心（右）
  textAlign(RIGHT, CENTER);
  textSize(36);
  let hearts = '';
  for (let i = 0; i < MAX_LIVES; i++) hearts += i < lives ? '♥' : '♡';
  fill(255, 90, 110);
  text(hearts, BASE_W - 20, 32);
  textAlign(CENTER, CENTER);
}

// 結束畫面（疊在遊戲畫面上）
function drawOverScreen() {
  fill(10, 12, 24, 220);
  rect(0, 0, BASE_W, BASE_H);

  fill(255, 215, 64);
  textSize(60);
  text(lives <= 0 ? '生命用完了' : '時間到！', BASE_W / 2, 110);

  fill(255);
  textSize(48);
  text('總分：' + score, BASE_W / 2, 200);
  textSize(28);
  fill(200, 215, 255);
  text('最高分：' + bestScore, BASE_W / 2, 255);

  fill(129, 199, 132);
  textSize(34);
  text(getGrade(), 30, 340, BASE_W - 60, 80);   // 文字框左上角為 (30, 340)，寬度扣掉左右邊距，文字在框內置中

  drawButton('重新開始', BASE_W / 2, 470);
  fill(180, 195, 235);
  textSize(22);
  text('按 Enter 或空白鍵也可以重新開始', BASE_W / 2, 545);
}

// 依分數取得評語
function getGrade() {
  for (let g of GRADES) {
    if (score >= g.min) return g.text;
  }
  return '';
}

// 畫按鈕（中心座標 cx, cy）
function drawButton(label, cx, cy) {
  fill(255, 183, 77);
  stroke(255, 236, 179);
  strokeWeight(3);
  rect(cx - 150, cy - 35, 300, 70, 16);
  noStroke();
  fill(50, 30, 10);
  textSize(40);
  text(label, cx, cy + 2);
}

// ==================== 輸入處理 ====================
// 螢幕座標 → 邏輯座標的 x
function toLogicalX(sx) {
  return (sx - offX) / scaleF;
}

// 移動籃子到指定邏輯 x（遊戲中才有效）
function movePaddleTo(lx) {
  if (state !== 'play') return;
  paddleX = constrain(lx, PADDLE_W / 2, BASE_W - PADDLE_W / 2);
}

// 開始畫面或結束畫面的「確認」動作（點擊 / Enter / 空白鍵）
function confirmAction() {
  if (state === 'start') {
    startGame();
  } else if (state === 'over' && millis() - overAt > RESTART_LOCK_MS) {
    startGame();
  }
}

function mouseMoved() { movePaddleTo(toLogicalX(mouseX)); }
function mouseDragged() { movePaddleTo(toLogicalX(mouseX)); }
function mousePressed() {
  confirmAction();
  movePaddleTo(toLogicalX(mouseX));
}

// 觸控：回傳 false 可避免頁面捲動與重複觸發滑鼠事件
function touchStarted() {
  confirmAction();
  if (touches.length > 0) movePaddleTo(toLogicalX(touches[0].x));
  return false;
}
function touchMoved() {
  if (touches.length > 0) movePaddleTo(toLogicalX(touches[0].x));
  return false;
}

// 鍵盤：Enter 或空白鍵開始 / 重新開始（左右移動在 updateGame 中處理）
function keyPressed() {
  if (keyCode === ENTER || key === ' ') {
    confirmAction();
    return false;
  }
  if (keyCode === LEFT_ARROW || keyCode === RIGHT_ARROW) return false;   // 避免頁面捲動
}
