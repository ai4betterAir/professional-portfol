// One source of truth for on-screen citations, scholarly metadata and reference managers.
export const kinds = {journal:'Journal article',conference:'Conference contribution',thesis:'Thesis'}
export const keywords = {
  'air-quality':'air pollution, particulate matter, air quality forecasting, sensor calibration',
  'deep-learning-hydrology':'hydrology, flood risk, streamflow, soil moisture',
  'water-resources':'water resources, irrigation, water demand, water quality',
  'climate-energy':'climate, solar energy, electricity demand, weather forecasts',
  'remote-sensing':'remote sensing, satellites, crop yields, agriculture',
  'ocean-climate':'sea level, oceans, climate',
  'materials-engineering':'materials science, construction, civil engineering',
  'education-analytics':'education, student performance, explainable artificial intelligence',
  'environmental-legacy':'environmental engineering, emissions, environmental impact'
}
export function reference(p, topic, base) {
  const authors=p.authors.split(/,\s*/).map(s=>s.trim()).filter(Boolean)
  const journal=p.type==='journal', thesis=p.type==='thesis'
  const path='papers/'+p.id+'.html'
  const url=base+path
  const doiURL=p.doi && 'https://doi.org/'+p.doi
  const external=p.record || doiURL || p.url
  const location=[p.journal,p.volume,p.pages].filter(Boolean).join(', ')
  const citation=`${p.authors} (${p.year}). ${p.title}. ${location}. ${doiURL||external||url}`
  const [,volume,issue]=/^(\d+)(?:\s*\(([^)]+)\))?$/.exec(p.volume||'')||[]
  const [start,end]=(p.pages||'').split(/[-–]/)
  const date=p.online || String(p.year)
  const terms=keywords[topic.id] || topic.title
  const meta={
    title:p.title,author:authors,publication_date:date.replaceAll('-','/'),doi:p.doi,
    journal_title:journal?p.journal:null,conference_title:p.type==='conference'?p.journal:null,
    dissertation_institution:thesis?p.institution:null,
    volume,issue,firstpage:start,lastpage:end,abstract_html_url:url,
    pdf_url:p.url?.endsWith('.pdf')?p.url:null,keywords:terms
  }
  const schema={
    '@context':'https://schema.org','@type':thesis?['ScholarlyArticle','Thesis']:'ScholarlyArticle',
    '@id':url+'#work',url,headline:p.title,name:p.title,datePublished:date,
    author:authors.map(name=>({'@type':'Person',name})),keywords:terms,
    identifier:p.doi && 'doi:'+p.doi,sameAs:[external,doiURL].filter((v,i,a)=>v&&a.indexOf(v)===i),
    isPartOf:thesis?undefined:{'@type':journal?'Periodical':'CreativeWork',name:p.journal},
    sourceOrganization:thesis?{'@type':'CollegeOrUniversity',name:p.institution}:undefined,
    pagination:p.pages||undefined
  }
  const bibType=journal?'article':thesis?(p.id==='doctoral-thesis-2022'?'phdthesis':'misc'):'inproceedings'
  const fields={
    author:authors.join(' and '),title:'{'+p.title+'}',year:p.year,
    journal:journal?p.journal:null,booktitle:p.type==='conference'?p.journal:null,
    school:bibType==='phdthesis'?p.institution:null,note:bibType==='misc'?p.journal+', '+p.institution:null,
    volume,number:issue,pages:p.pages?.replace(/[-–]/g,'--'),doi:p.doi,url:external||url
  }
  const bib=`@${bibType}{${p.id},\n`+Object.entries(fields).filter(([,v])=>v)
    .map(([key,v])=>'  '+key+' = {'+(key==='url'?v:String(v).replace(/[&%$#_]/g,'\\$&'))+'}').join(',\n')+'\n}\n'
  const risFields={TY:journal?'JOUR':thesis?'THES':'CONF',AU:authors.map(s=>{
    const names=s.split(/\s+/)
    return names.length===1?s:names.pop()+', '+names.join(' ')
  }),TI:p.title,PY:p.year,JO:journal?p.journal:null,T2:p.type==='conference'?p.journal:null,
    PB:p.institution,VL:volume,IS:issue,SP:start,EP:end,DO:p.doi,UR:external||url}
  const ris=Object.entries(risFields).filter(([,v])=>v).flatMap(([k,v])=>[v].flat().map(s=>k+'  - '+s)).join('\n')+'\nER  -\n'
  return {p,topic,authors,location,citation,path,url,external,terms,meta,schema,bib,ris}
}
