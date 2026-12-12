window.CourseView=(()=>{
  const action=(op,label,cls='btn',glyph='',value='',disabled=false)=>btn('course-'+op,label,cls,glyph,'data-value="'+E(value)+'"'+(disabled?' disabled':''));
  const primary=(op,label,value='',disabled=false)=>action(op,label,'btn primary-btn','',value,disabled);
  const foot=(...items)=>'<div class="course-actions">'+items.join('')+'</div>';
  const snd=(op,label,value='')=>action(op,icon('volume',15)+' '+E(label),'audio-btn','',value);
  const jp=s=>'<span lang="ja">'+E(s)+'</span>';
  function highlight(line,phrase){
    if(!phrase||!line.includes(phrase))return E(line);
    const i=line.indexOf(phrase);
    return E(line.slice(0,i))+'<mark>'+E(phrase)+'</mark>'+E(line.slice(i+phrase.length));
  }
  const shell=(meta,title,html)=>'<section class="course-card"><div class="course-meta">'+E(meta)+'</div><h2>'+E(title)+'</h2>'+html+'</section>';
  return {action,primary,foot,snd,jp,highlight,shell};
})();
