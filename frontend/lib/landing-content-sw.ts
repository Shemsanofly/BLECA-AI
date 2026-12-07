/**
 * Home page copy in Kiswahili. Downloaded only when someone switches language.
 * Have a Kiswahili speaker review it before a pilot, as for the rest of the interface.
 */
import { LANDING_EN, type LandingCopy } from "@/lib/landing-content";

const [list, speed, chain] = LANDING_EN.samples;

const sw: LandingCopy = {
  nav: { why: "Kwa nini", how: "Inavyofanya kazi", evidence: "Ushahidi", inside: "Ndani ya mfumo", who: "Ni kwa ajili ya nani" },
  hero: {
    by: "Kutoka BLECA SMARTLABS · Kiingereza na Kiswahili",
    title: "Jifunze ujuzi wa teknolojia na mkufunzi wa AI unayeweza kumhakiki.",
    body: "BLECA AI hukuandalia njia ya kujifunza kulingana na malengo na kiwango chako. Mkufunzi wake hujibu kutoka kwenye nyenzo zilizoidhinishwa za kozi zako pekee, huonyesha ukurasa ambao kila jibu limetoka, na husema wazi pale nyenzo zisipojibu swali lako.",
    points: ["Ramani yako binafsi", "Majibu yenye vyanzo", "Inafanya kazi kwenye simu, hata bila mtandao"],
  },
  demo: {
    label: "Jaribu: jinsi mkufunzi anavyoamua",
    pick: "Chagua swali",
    sampleNote: "Kozi, vipande na alama za mfano, kuonyesha jinsi inavyofanya kazi. Mkufunzi halisi hutumia kozi zako.",
    fromMaterials: "Kutoka kwenye nyenzo za kozi",
    general: "Mwongozo wa jumla",
  },
  samples: [
    { ...list, question: "List ni nini?",
      answer: "List huhifadhi thamani kadhaa kwa mpangilio, ndani ya mabano ya mraba: fruits = [\"mango\", \"banana\"]. Kipengele cha kwanza ni fruits[0]." },
    { ...speed, question: "Je, Python ni ya kasi kuliko C?",
      answer: "Nyenzo za kozi zinataja kasi ya Python lakini hazilinganishi na C. Mwongozo wa jumla: programu za C kwa kawaida huenda kasi zaidi; Python kwa kawaida ni rahisi na haraka kuandika." },
    { ...chain, question: "Blockchain ni nini?",
      answer: "Nyenzo za kozi zako hazielezi blockchain. Mwongozo wa jumla: blockchain ni kumbukumbu ya pamoja ambayo kompyuta nyingi huiweka sawa, hivyo hakuna moja inayoweza kuibadilisha kimya kimya." },
  ],
  why: {
    title: "Kwa nini wanafunzi hukwama",
    body: "Kujifunza programu peke yako ni kugumu tayari. Hizi ndizo pengo ambazo BLECA AI imejengwa kuziba.",
    items: [
      { title: "Chatbot huonekana na uhakika, hata zinapokosea.", body: "Mwanafunzi anayeanza hawezi kutofautisha jibu sahihi na lililobuniwa. Kosa linalosemwa kwa uhakika hugharimu saa nyingi, na imani." },
      { title: "Mpangilio mmoja wa kozi kwa kila mtu.", body: "Wanaoanza hupotea katikati, na wanaojua misingi tayari huirudia." },
      { title: "Walimu hawaoni maswali ambayo nyenzo zao haziwezi kujibu.", body: "Mwanafunzi akikwama nyumbani, pengo katika kozi hubaki limefichika kwa wale ambao wangeweza kulirekebisha." },
      { title: "Nyenzo nyingi hudhani Kiingereza na mtandao imara.", body: "Wanafunzi wanaofikiri kwa Kiswahili, au wanaosoma kwenye simu yenye data isiyo thabiti, huachwa nyuma." },
    ],
  },
  loop: {
    title: "Kila jibu huja na ushahidi wake.",
    body: "Mkufunzi hufanya kazi kama msaidizi makini wa kufundisha aliyefungua kitabu cha kozi. Hutafuta kwanza, na hukuambia pale kitabu kisiposema.",
    steps: [
      { title: "Unauliza kwa maneno yako", body: "Kwa Kiingereza au Kiswahili, kuhusu kozi yoyote uliyojiandikisha." },
      { title: "Hutafuta kwenye nyenzo zilizoidhinishwa tu", body: "PDF za kozi zilizoidhinishwa na wafanyakazi, kutoka kwenye kozi zako. Hakuna kingine." },
      { title: "Kila kipande hupewa alama ya ukaribu", body: "Ni vipande vilivyo juu ya mstari maalum tu vinavyopewa AI. Vingine unaonyeshwa, lakini havitumiki." },
      { title: "Jibu hunukuu vyanzo vyake, au husema haliwezi", body: "Majibu yanayotokana na nyenzo hutaja nyenzo na ukurasa. Mengine huwekwa alama ya mwongozo wa jumla." },
      { title: "Wafanyakazi wa kozi huona kisichojibiwa", body: "Maswali ambayo nyenzo hazikuweza kujibu, na majibu yaliyokadiriwa kuwa hayasaidii, huenda kwenye orodha ya mapitio, ili kozi iboreke." },
    ],
    closing: "Mwanafunzi anayefuata akiuliza, hupata nyenzo mpya.",
  },
  inside: {
    title: "Ndani ya mfumo",
    body: "Programu ya wavuti, API na hifadhidata, na AI pale inapostahili. Kila sehemu inaweza kubadilishwa na imejaribiwa.",
    tiers: [
      { name: "Programu ya wavuti", items: ["Next.js, inaweza kusakinishwa kwenye simu", "Kiingereza na Kiswahili kila ukurasa", "Kurasa ulizofungua karibuni hufanya kazi bila mtandao", "Mandhari angavu na giza, zimekaguliwa ufikivu"] },
      { name: "API", items: ["FastAPI, hukagua kuingia na jukumu kila ombi", "Mawakala wanne wa AI: wasifu, ramani, mkufunzi, usahihishaji", "Mawakala hupendekeza; mfumo huthibitisha na kuhifadhi", "Kikomo cha AI kwa saa kwa kila mtu"] },
      { name: "Data na AI", items: ["PostgreSQL kwa kumbukumbu za kujifunza", "Hifadhi ya faragha kwa PDF za kozi", "Google Gemini kwa maandishi na embeddings", "Kila ombi la AI hurekodiwa na muda wake na matumizi ya tokeni"] },
    ],
    safeguardsTitle: "Kinga",
    safeguards: [
      "Mkufunzi hawezi kudai jibu limetoka kwenye nyenzo bila nukuu halali.",
      "Ramani zinaweza kuwa na kozi halisi zilizochapishwa tu, kwa mpangilio wa masharti ya awali.",
      "Maandishi ya mwanafunzi na faili za kozi huchukuliwa kama data, kamwe si maagizo kwa AI.",
      "Alama za AI haziwezi kuzidi alama za swali; watu hupitia kile ambacho AI haiwezi kusahihisha.",
      "Kila badiliko hupitia majaribio ya backend, hifadhidata na kivinjari, pamoja na ukaguzi wa ufikivu na kasi.",
    ],
  },
  next: {
    title: "Kinachofuata",
    body: "Kilichopo leo, na tunachopanga kujenga baadaye.",
    nowLabel: "Leo",
    now: ["Ramani binafsi kutoka kwenye wasifu na jaribio la awali", "Mkufunzi anayenukuu vyanzo na kuonyesha ushahidi", "Usahihishaji unaosaidiwa na AI na kupitiwa na watu", "Ushauri wa mentor, vyeti vinavyothibitishwa, takwimu za kozi"],
    nextLabel: "Tunachopanga",
    later: ["Kupanga maswali yasiyojibiwa kwa mada, ili wafanyakazi waone mapengo makubwa kwanza", "Kusoma PDF zilizochanganuliwa (utambuzi wa maandishi)", "Kupendekeza mentor kwa AI kulingana na malengo na utaalamu", "Kuunganisha wanafunzi na miradi na mafunzo kazini"],
  },
  team: { title: "Timu", body: "BLECA AI imesanifiwa na kujengwa na BLECA SMARTLABS." },
  footer: { madeBy: "BLECA AI ni bidhaa ya BLECA SMARTLABS.", explore: "Gundua" },
};

export default sw;
