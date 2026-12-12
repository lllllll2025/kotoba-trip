(() => {
  'use strict';

  const frames = [
    {
      key: 'c1', speaker: '旅人', jp: 'あれ、赤い手帳が落ちていますよ。',
      spoken: 'あれ、赤い手帳が落ちていますよ。',
      kana: 'あれ、あかいてちょうがおちていますよ。',
      zh: '咦，有一本红色手帖掉在地上了。',
      image: '喫茶店门口，旅人蹲下来，发现脚边躺着一本红色手帖。'
    },
    {
      key: 'c2', speaker: '旅人', jp: '美咲さん、この手帳はだれのですか。',
      spoken: 'みさきさん、この手帳はだれのですか。',
      kana: 'みさきさん、このてちょうはだれのですか。',
      zh: '美咲，这本手帖是谁的？',
      image: '旅人拿起手帖，向吧台后的短发店主美咲询问。'
    },
    {
      key: 'c3', speaker: '美咲', jp: 'わたしのです。拾ってくれて、ありがとうございます。',
      spoken: 'わたしのです。拾ってくれて、ありがとうございます。',
      kana: 'わたしのです。ひろってくれて、ありがとうございます。',
      zh: '是我的。谢谢你帮我捡起来。',
      image: '美咲笑着从旅人手中接回手帖。'
    }
  ];
  window.COMIC_AUDIO = frames.map(({key, spoken}) => [key, spoken]);

  let dispose = null;
  window.stopComic = () => {
    if (dispose) dispose();
    dispose = null;
  };

  window.renderComic = (el, play, stop) => {
    window.stopComic();
    el.innerHTML = `
      <article class="kt-comic">
        <h2>落下的手帖</h2>
        <div class="kt-comic-layout">
          <div class="kt-comic-window" role="img"><div class="kt-comic-art"></div></div>
          <div class="kt-comic-script">
            <p class="kt-comic-byline"><span class="kt-comic-number"></span><strong class="kt-comic-speaker"></strong></p>
            <div aria-live="polite" aria-atomic="true">
              <p class="kt-comic-jp" lang="ja"></p>
              <p class="kt-comic-kana" lang="ja"></p>
              <p class="kt-comic-zh"></p>
            </div>
            <div class="kt-comic-switches">
              <button type="button" data-comic="kana" aria-pressed="true">假名</button>
              <button type="button" data-comic="zh" aria-pressed="false">中文</button>
            </div>
          </div>
        </div>
        <div class="kt-comic-actions">
          <button class="kt-comic-main" type="button" data-comic="toggle"></button>
          <button type="button" data-comic="restart">从头播放</button>
        </div>
        <div class="kt-comic-frames" aria-label="单独播放分镜">
          <span>逐格听</span>
          <button type="button" data-comic-frame="0" aria-label="单独播放第一格">1</button>
          <button type="button" data-comic-frame="1" aria-label="单独播放第二格">2</button>
          <button type="button" data-comic-frame="2" aria-label="单独播放第三格">3</button>
        </div>
        <section class="kt-comic-question" hidden>
          <h3>旅人捡到的是谁的手帖？</h3>
          <div class="kt-comic-choices">
            <button type="button" data-answer="0">旅人的</button>
            <button type="button" data-answer="1">美咲的</button>
            <button type="button" data-answer="2">另一位客人的</button>
          </div>
          <p class="kt-comic-feedback" aria-live="polite"></p>
        </section>
      </article>`;

    const get = selector => el.querySelector(selector);
    const scene = get('.kt-comic-window');
    const art = get('.kt-comic-art');
    const controls = get('[data-comic="toggle"]');
    const question = get('.kt-comic-question');
    const status = get('.kt-comic-feedback');
    const frameButtons = [...el.querySelectorAll('[data-comic-frame]')];
    let index = 0;
    let mode = 'idle';
    let timer = 0;
    let generation = 0;
    let played = false;
    let showKana = true;
    let showZh = false;

    function halt() {
      generation++;
      clearTimeout(timer);
      if (mode === 'sequence' || mode === 'single') stop();
      art.classList.remove('is-moving');
    }
    function draw() {
      const frame = frames[index];
      art.style.backgroundPosition = (index * 50) + '% 50%';
      scene.setAttribute('aria-label', frame.image);
      get('.kt-comic-number').textContent = '第 ' + (index + 1) + ' 格 / 3';
      get('.kt-comic-speaker').textContent = frame.speaker;
      get('.kt-comic-jp').textContent = frame.jp;
      get('.kt-comic-kana').textContent = frame.kana;
      get('.kt-comic-zh').textContent = frame.zh;
      get('.kt-comic-kana').hidden = !showKana;
      get('.kt-comic-zh').hidden = !showZh;
      get('[data-comic="kana"]').setAttribute('aria-pressed', String(showKana));
      get('[data-comic="zh"]').setAttribute('aria-pressed', String(showZh));
      controls.textContent = mode === 'sequence' || mode === 'single' ? '暂停' :
        mode === 'paused' ? '从本格继续' : mode === 'ended' ? '重看短漫' : '播放短漫';
      frameButtons.forEach((b, n) => b.setAttribute('aria-current', n === index ? 'step' : 'false'));
    }
    function start(n, continuous) {
      halt();
      index = n;
      mode = continuous ? 'sequence' : 'single';
      const key = frames[n].key;
      const clipSeconds = window.AUDIO_EXTRA?.comic?.[key]?.[1];
      const seconds = Number.isFinite(clipSeconds) && clipSeconds > 0 ? clipSeconds : [3.6, 4, 5][n];
      draw();
      art.style.setProperty('--comic-duration', (seconds + 0.6) + 's');
      // Restart the camera motion even when replaying the same panel.
      void art.offsetWidth;
      art.classList.add('is-moving');
      play(key);
      const ticket = generation;
      timer = setTimeout(() => {
        if (generation !== ticket || !el.isConnected) return;
        if (continuous && n + 1 < frames.length) {
          start(n + 1, true);
          return;
        }
        halt();
        mode = continuous ? 'ended' : 'idle';
        if (n === frames.length - 1) {
          played = true;
          question.hidden = false;
        }
        draw();
      }, seconds * 1000 + 650);
    }
    function pause() {
      halt();
      mode = 'paused';
      draw();
    }
    function onClick(event) {
      const b = event.target.closest('button');
      if (!b || !el.contains(b)) return;
      if (b.hasAttribute('data-comic-frame')) {
        start(Number(b.dataset.comicFrame), false);
        return;
      }
      if (b.hasAttribute('data-answer') && played) {
        const correct = b.dataset.answer === '1';
        status.textContent = correct
          ? '答对了。最后说「わたしのです」的人是美咲。の代替前面提到的手帖。'
          : '再听第三格。留意说「わたしのです」的人是谁。';
        status.classList.toggle('is-correct', correct);
        for (const choice of el.querySelectorAll('[data-answer]')) choice.setAttribute('aria-pressed', String(choice === b));
        return;
      }
      switch (b.dataset.comic) {
        case 'toggle':
          if (mode === 'sequence' || mode === 'single') pause();
          else start(mode === 'paused' ? index : 0, true);
          break;
        case 'restart': start(0, true); break;
        case 'kana': showKana = !showKana; draw(); break;
        case 'zh': showZh = !showZh; draw(); break;
      }
    }
    function onVisibility() {
      if (document.hidden && (mode === 'sequence' || mode === 'single')) pause();
    }
    el.addEventListener('click', onClick);
    document.addEventListener('visibilitychange', onVisibility);
    dispose = () => {
      halt();
      el.removeEventListener('click', onClick);
      document.removeEventListener('visibilitychange', onVisibility);
    };
    draw();
  };
})();
