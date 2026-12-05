export const services = [
  ['full-car-respray','Full Car Respray','全车喷漆','Restore the finish across your entire vehicle.','恢复全车漆面。','paint'],
  ['panel-repainting','Panel Repainting','单块车身喷漆','Refinish individual panels with colour matching in mind.','为个别车身面板重新喷漆，并评估配色。','panel'],
  ['scratch-repair','Scratch Repair','刮痕修复','Explore the right repair for the depth and location of a scratch.','根据刮痕的深度及位置评估修复方式。','scratch'],
  ['body-repair','Body Repair','车身维修','Get dents and panel damage assessed before choosing a repair.','先评估凹陷及面板损伤，再选择维修方式。','body'],
  ['pdr','Paintless Dent Repair','无痕凹陷修复','Assess suitable dents for repair while keeping the original paint.','评估凹陷是否适合保留原漆修复。','dent']
].map(([slug,en,zh,description,descriptionZh,icon])=>({slug,en,zh,description,descriptionZh,icon}));
export const titles = {
  '/':['Home','首页'], '/about':['About Us','关于我们'], '/services':['Services','服务'],
  '/paint-packages':['Paint Packages','漆料配套'], '/certifications':['Professional Certifications','专业认证'],
  '/before-after':['Before & After','修复前后'], '/knowledge-centre':['Knowledge Centre','知识中心'],
  '/faq':['FAQ','常见问题'], '/contact':['Contact Us','联系我们'], '/quote':['Request a Quote','获取报价'],
  '/privacy':['Privacy Choices','隐私选择']
};
export const faqs = [
  ['How much does a repair cost?','维修费用是多少？','Pricing is pending workshop confirmation. Share photos, your vehicle model and the areas affected for an assessment.','价格待车坊确认。请提供照片、车型和受损位置以便评估。'],
  ['Is my dent suitable for PDR?','我的凹陷适合 PDR 吗？','An inspection is needed. Paint condition, dent shape, panel location and access can affect suitability.','需检查后才能确认。漆面状况、凹陷形状、面板位置和操作空间都可能影响适用性。'],
  ['How long is the paint warranty?','漆面保固多久？','Japanese paint packages have a 2–3 year range and German packages a 4–5 year range. Actual coverage depends on the selected package and warranty terms.','日本漆保固范围为 2–3 年，德国漆为 4–5 年。实际保障取决于所选配套及保固条款。'],
  ['What photos should I take?','应该拍摄哪些照片？','Take one wide photo showing the affected panel and one close-up in good light. For dents, add a photo from an angle.','请在光线充足时拍摄受损面板全景及特写。若为凹陷，可加拍一张斜角照片。']
];
export const articles = [
  ['pdr-or-repaint','When is PDR an option?','何时可考虑 PDR？',[
    ['Paintless dent repair may be an option for some dents where the paint is intact. A workshop inspection can check the dent shape, panel construction and available access.','某些漆面完好的凹陷可考虑无痕修复。车坊可检查凹陷形状、面板结构和操作空间。'],
    ['If paint is cracked or missing, ask about refinishing options as part of the assessment.','若漆面破裂或脱落，请在评估时询问重新喷漆的方案。']]],
  ['repair-photos','Photos to prepare for a quote','询价前要准备的照片',[
    ['Start with a photo of the whole panel, then take a close-up. An angled photo can make a dent easier to see. Share the model and affected panel when you enquire.','先拍整个面板，再拍受损位置特写。斜角照片更容易看清凹陷。咨询时请提供车型和受损面板。']]]
];
export const packageNote = ['Actual warranty depends on the selected package and its warranty terms.','实际保固根据所选配套及保固条款。'];

export const publicRoutes = content=>[
  ...Object.keys(titles),
  ...services.map(s=>'/services/'+s.slug),
  ...articles.map(a=>'/knowledge-centre/'+a[0]),
  ...content.entries.filter(e=>e.published&&['service','page'].includes(e.kind)).map(e=>(e.kind==='service'?'/services/':'/pages/')+e.slug)
];
export const localizedPaths = content=>publicRoutes(content).flatMap(p=>[p,'/zh'+(p==='/'?'':p)]);
