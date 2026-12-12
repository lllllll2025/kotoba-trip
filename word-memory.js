// Each day is a local calendar date. Several practice modes can grade the same word.
(() => {
  const intervals = [1,3,7,14,30];
  const calendarDay = (date=new Date()) =>
    Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()) / 86400000;
  function migrate(record, day=calendarDay()){
    if(record.review || !['known','weak','learning','seen'].includes(record.status))return;
    const previouslyPassed=record.status==='known';
    record.review={level:previouslyPassed?1:0,due:day,lastWin:null};
    if(previouslyPassed)record.status='review';
  }
  function grade(record, correct, day=calendarDay()){
    const m=record.review ||= {level:0,due:day,lastWin:null};
    m.practiced=Date.now();
    if(!correct){
      m.level=0;m.due=day;record.status='weak';record.saved=true;
      record.errors=(record.errors||0)+1;
      return;
    }
    if(m.level===0 || (m.due<=day && m.lastWin!==day)){
      m.level=Math.min(intervals.length,m.level+1);
      m.due=day+intervals[m.level-1];m.lastWin=day;
    }
    record.status=m.level>=3?'known':'review';
  }
  const fold=s=>String(s||'').normalize('NFKC').trim().replace(/[\s。.!！?？、・~〜]/gu,'')
    .replace(/[ァ-ヶ]/gu,c=>String.fromCharCode(c.charCodeAt(0)-96));
  const alternate=[
    ['はじめまして','初めまして'],['かぎ','鍵'],['かばん','鞄'],['受付','受け付け','受付け'],['入り口','入口'],
    ['友達','友だち'],['コーヒー','珈琲'],['卵','玉子'],['リンゴ','林檎'],['にぎやか','賑やか'],['唐揚げ','から揚げ','空揚げ'],
    ['焼き鳥','焼鳥'],['はがき','葉書','葉がき'],['引き出し','引出し'],['かまいません','構いません'],['立入禁止','立ち入り禁止','立入り禁止'],
    ['もちろん','勿論'],['まず','先ず'],['さらに','更に'],['そろいます','揃います'],['昼ご飯','昼御飯'],['いちばん','一番'],
    ['繰り返します','くり返します','繰返します'],['町並み','街並み'],['レモン','檸檬'],['おっしゃいます','仰います'],['先ほど','先程'],['私ども','私共']
  ];
  const otherForms=new Map(alternate.flatMap(group=>group.map(form=>[fold(form),group.map(fold)])));
  function accepts(answer,forms){
    const a=fold(answer);
    if(!a)return false;
    if(forms.some(form=>fold(form)===a))return true;
    if(forms[0]==='わたし'&&a==='私')return true;
    return otherForms.get(fold(forms[0]))?.includes(a)||false;
  }
  window.SpacedWords={grade,migrate,calendarDay,accepts};
})();
