(() => {
  let disposeCurrent = null;
  const limitSeconds = 30;

  function unmountSpeaking() {
    disposeCurrent?.();
  }

  function mountSpeaking(el, { target, play, stopAudio, onDone, onCancel }) {
    unmountSpeaking();
    const [sentence, kana, translation] = target;
    const ownSentence=typeof play!=='function',answering=ownSentence&&!sentence;
    const panel = document.createElement('section');
    panel.className = 'spk';
    panel.setAttribute('aria-label', '跟读练习');
    panel.innerHTML = `
      <div class="spk-head">
        <h3>跟读练习</h3>
        <button type="button" class="spk-close" data-act="close" aria-label="关闭跟读练习">×</button>
      </div>
      <div class="spk-quote">
        <p class="spk-jp" lang="ja" data-ref="sentence"></p>
        <p class="spk-kana" lang="ja" data-ref="kana"></p>
        <p class="spk-translation" data-ref="translation"></p>
        <button type="button" class="spk-example" data-act="sample">▷ 听日语示范</button>
      </div>
      <p class="spk-status" role="status" data-ref="status"></p>
      <p class="spk-time" aria-hidden="true" data-ref="timer" hidden></p>
      <div class="spk-actions">
        <button type="button" class="spk-primary" data-act="record">开始录音</button>
        <button type="button" class="spk-primary" data-act="stop" hidden>结束录音</button>
        <button type="button" class="spk-secondary" data-act="replay" hidden>回听我的录音</button>
        <button type="button" class="spk-primary" data-act="done" hidden>已回听，完成练习</button>
        <button type="button" class="spk-secondary" data-act="manual">不用麦克风跟读</button>
        <button type="button" class="spk-primary" data-act="said" hidden>我已开口说完</button>
        <button type="button" class="spk-primary" data-act="selfDone" hidden>能独立说出，完成练习</button>
        <button type="button" class="spk-secondary" data-act="again" hidden>还不熟，再练一次</button>
      </div>`;
    if(ownSentence)panel.querySelector('h3').textContent='用自己的话说';
    el.replaceChildren(panel);
    const refs = Object.fromEntries([...panel.querySelectorAll('[data-ref]')].map(node => [node.dataset.ref, node]));
    const buttons = Object.fromEntries([...panel.querySelectorAll('[data-act]')].map(node => [node.dataset.act, node]));
    refs.sentence.textContent = sentence;
    refs.kana.textContent = kana;
    refs.translation.textContent = translation;

    if(answering)buttons.manual.textContent='不用麦克风，直接说';
    const canRecord = Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
    let phase = 'idle';
    let disposed = false;
    let attempt = 0;
    let stream, recorder, recordingUrl, playback, observer, clock;
    let hasListened = false;
    let isPlaying = false;
    let errorMessage = '';

    function render() {
      if (disposed) return;
      const active = phase === 'recording';
      const reviewing = phase === 'review';
      const ready = phase === 'idle' || reviewing;
      const canSample = !['requesting', 'recording', 'finishing'].includes(phase);
      const visibility = {
        sample: !ownSentence, close: true, record: canRecord && ready, stop: active, replay: reviewing,
        done: reviewing && hasListened, manual: ready || phase === 'requesting',
        said: phase === 'manual', selfDone: phase === 'selfReview', again: phase === 'selfReview'
      };
      for (const [action, shown] of Object.entries(visibility)) buttons[action].hidden = !shown;
      buttons.sample.disabled = !canSample;
      buttons.record.textContent = reviewing ? '重新录音' : '开始录音';
      buttons.record.classList.toggle('spk-primary', !reviewing);
      buttons.record.classList.toggle('spk-secondary', reviewing);
      buttons.replay.textContent = isPlaying ? '停止回听' : '回听我的录音';
      refs.timer.hidden = !active;
      const messages = {
        idle: answering?'听过问题后，用自己的话回答。可以录下再听，也可以不用麦克风。':canRecord ? (ownSentence?'把自己写的句子说出来，再回听录音。':'听一句，再用自己的声音说一遍。录音只保留到本次练习结束。') : (ownSentence?'可以直接读出自己写的句子，再核对想表达的意思。':'当前环境无法录音。可以听示范后开口跟读，自己检查这句话。'),
        requesting: '请在浏览器中允许使用麦克风，或选择不用麦克风跟读。',
        recording: answering?'正在录音，请用日语回答。':'正在录音，请用日语说出上面的句子。',
        finishing: '正在准备回放…',
        review: hasListened ? '对照示范，留意长音、促音和句尾的语气。满意后即可完成。' : '回听自己的声音，比较每一拍的长短和句尾的语气。',
        manual: ownSentence?'移开视线，试着把自己的意思说出来。':'听示范，再移开视线，开口对角色说出这句话。',
        selfReview: '回想刚才的回答：你能独立说完整句，传达原来的意思吗？'
      };
      refs.status.textContent = errorMessage || messages[phase];

    }

    function stopPlayback() {
      isPlaying = false;
      if (!playback) return;
      playback.onended = playback.onerror = null;
      playback.pause();
      playback.removeAttribute('src');
      playback.load();
      playback = null;
    }

    function discardClip() {
      stopPlayback();
      if (recordingUrl) URL.revokeObjectURL(recordingUrl);
      recordingUrl = null;
      hasListened = false;
    }

    function stopTracks(mediaStream) {
      mediaStream?.getTracks().forEach(track => track.stop());
    }

    function resetCapture() {
      clearInterval(clock);
      if (recorder) {
        recorder.ondataavailable = recorder.onstop = recorder.onerror = null;
        if (recorder.state !== 'inactive') {
          try { recorder.stop(); } catch { /* Track already stopped. */ }
        }
        recorder = null;
      }
      stopTracks(stream);
      stream = null;
    }

    function finishRecording() {
      if (phase !== 'recording') return;
      phase = 'finishing';
      clearInterval(clock);
      render();
      if (recorder?.state === 'recording') recorder.stop();
    }

    async function startRecording() {
      if (!canRecord || !['idle', 'review'].includes(phase)) return;
      const thisAttempt = ++attempt;
      stopAudio();
      stopPlayback();
      errorMessage = '';
      phase = 'requesting';
      render();
      try {
        const incoming = await navigator.mediaDevices.getUserMedia({audio: true});
        if (disposed || thisAttempt !== attempt) {
          stopTracks(incoming);
          return;
        }
        stream = incoming;
        const writer = new MediaRecorder(incoming);
        recorder = writer;
        const chunks = [];
        writer.ondataavailable = event => { if (event.data?.size) chunks.push(event.data); };
        writer.onerror = () => {
          if (disposed || writer !== recorder) return;
          resetCapture();
          phase = recordingUrl ? 'review' : 'idle';
          errorMessage = '录音中断了。请重试，或选择不用麦克风跟读。';
          render();
        };
        writer.onstop = () => {
          if (disposed || writer !== recorder) return;
          clearInterval(clock);
          stopTracks(stream);
          stream = recorder = null;
          if (chunks.length) {
            discardClip();
            recordingUrl = URL.createObjectURL(new Blob(chunks, {type: writer.mimeType || chunks[0].type}));
            phase = 'review';
          } else {
            phase = recordingUrl ? 'review' : 'idle';
            errorMessage = '没有收到录音数据。请再试一次，或改用开口自评。';
          }
          render();
        };
        writer.start();
        phase = 'recording';
        const started = Date.now();
        const updateTime = () => {
          const elapsed = Math.min(limitSeconds, Math.floor((Date.now() - started) / 1000));
          refs.timer.textContent = '● ' + String(elapsed).padStart(2, '0') + ' / ' + limitSeconds + ' 秒';
          if (elapsed >= limitSeconds) finishRecording();
        };
        updateTime();
        clock = setInterval(updateTime, 250);
        render();
      } catch (error) {
        if (disposed || thisAttempt !== attempt) return;
        resetCapture();
        phase = recordingUrl ? 'review' : 'idle';
        errorMessage = error.name === 'NotAllowedError'
          ? '麦克风未获授权。可在浏览器中允许后重试，也可选择不用麦克风跟读。'
          : '当前无法连接麦克风。可重新录音，或选择不用麦克风跟读。';
        render();
      }
    }

    async function replayRecording() {
      if (phase !== 'review' || !recordingUrl) return;
      stopAudio();
      if (isPlaying) {
        stopPlayback();
        render();
        return;
      }
      stopPlayback();
      const clip = new Audio(recordingUrl);
      playback = clip;
      isPlaying = true;
      errorMessage = '';
      clip.onended = () => {
        if (playback !== clip || disposed) return;
        isPlaying = false;
        hasListened = true;
        render();
      };
      function failed() {
        if (playback !== clip || disposed) return;
        stopPlayback();
        errorMessage = '回放未能开始。可以重试或改用开口自评。';
        render();
      }
      clip.onerror = failed;
      render();
      try { await clip.play(); } catch { failed(); }
    }

    function closeWith(callback) {
      unmountSpeaking();
      callback?.();
    }

    function handleClick(event) {
      const button = event.target.closest('button[data-act]');
      if (!button || button.hidden || button.disabled) return;
      const action = button.dataset.act;
      if (action === 'close') return closeWith(onCancel);
      if (action === 'sample') {
        stopPlayback();
        stopAudio();
        play(sentence);
        render();
      } else if (action === 'record') {
        startRecording();
      } else if (action === 'stop') {
        finishRecording();
      } else if (action === 'replay') {
        replayRecording();
      } else if (action === 'manual' || action === 'again') {
        ++attempt;
        resetCapture();
        discardClip();
        stopAudio();
        errorMessage = '';
        phase = 'manual';
        render();
      } else if (action === 'said' && phase === 'manual') {
        phase = 'selfReview';
        render();
      } else if (action === 'done' && phase === 'review' && hasListened) {
        closeWith(() => onDone('recorded'));
      } else if (action === 'selfDone' && phase === 'selfReview') {
        closeWith(() => onDone('self'));
      }
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      ++attempt;
      disposeCurrent = null;
      observer?.disconnect();
      window.removeEventListener('pagehide', dispose);
      panel.removeEventListener('click', handleClick);
      resetCapture();
      discardClip();
      stopAudio();
      panel.remove();
    }
    disposeCurrent = dispose;
    panel.addEventListener('click', handleClick);
    window.addEventListener('pagehide', dispose);
    if (panel.isConnected) {
      observer = new MutationObserver(() => { if (!panel.isConnected) dispose(); });
      observer.observe(document.documentElement, {childList: true, subtree: true});
    }
    render();
    return dispose;
  }

  window.mountSpeaking = mountSpeaking;
  window.unmountSpeaking = unmountSpeaking;
})();
