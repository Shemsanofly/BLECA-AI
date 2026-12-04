/**
 * Privacy notice text. It describes what this codebase actually does; review it (and
 * the services named) with whoever is responsible for data protection before a pilot.
 */
export const PRIVACY_UPDATED = "2026-12-04";

type Section = { title: string; body: string[] };

export const PRIVACY: Record<"en" | "sw", { intro: string; sections: Section[] }> = {
  en: {
    intro: "This notice explains what information BLECA AI keeps about you, why, who can see it, and how you can download it or delete it.",
    sections: [
      { title: "What we collect", body: [
        "Your account: your name and email address. Your password is handled by our sign-in provider (Supabase); we never see it.",
        "Your learning profile: your interests, goals, education level, current level and preferred language.",
        "Your learning activity: courses you join, lessons you complete, your assessment answers and scores, your skill levels and your learning roadmap.",
        "Your questions to the AI Tutor, its answers, and whether you rated an answer helpful (with any note you added).",
        "Mentoring: who your mentor is, and the dates and notes of your sessions.",
        "Your certificates and the notifications we send you.",
        "Technical information: error reports from the app (without your name or email address) and basic server logs of which pages were requested.",
      ] },
      { title: "Why we use it", body: [
        "To personalise your learning: your profile and assessment results shape your roadmap, and the AI Tutor uses your course materials to answer you.",
        "To track your progress, review your written answers, issue certificates and connect you with a mentor.",
        "To notify you about reviews, mentoring and certificates, and to keep the service working and secure.",
        "We use your information because you agreed to it when you set up your learning profile, and because we need it to provide the service you signed up for.",
      ] },
      { title: "AI processing", body: [
        "To create your roadmap, answer your Tutor questions and grade written answers, we send the relevant information (your question, profile details or answer, and parts of course materials) to Google's Gemini service, which processes it on our behalf.",
        "AI suggestions never decide anything on their own: your scores are calculated by our system, and people review answers the AI could not grade.",
      ] },
      { title: "Who can see your information", body: [
        "You can see all of it.",
        "Course instructors and administrators can see your progress and assessment answers so they can run courses and review your work.",
        "To improve courses, instructors and administrators can see AI Tutor questions and answers about their courses, with any rating and note, but not who asked them.",
        "Your mentor can see your name, email address, goals, interests, how many courses you have taken, and your session notes.",
        "Anyone you give a certificate code to can check it is genuine. They see your name, the course and the date.",
        "Service providers process information for us: Supabase (sign-in and file storage), Google (Gemini AI), our hosting providers, and, if enabled, our email and error-reporting services. They may only use it to provide their service to us.",
      ] },
      { title: "How long we keep it", body: [
        "We keep your information while your account is open. When you delete your account, your information is deleted straight away.",
        "Records you created for other people, such as courses you wrote or answers you reviewed, stay so that others can keep using them, but no longer show your name. We keep an anonymous note that an account was deleted.",
      ] },
      { title: "Your rights", body: [
        "Download a copy of your information, and delete your account, at any time from your Account page.",
        "Correct your learning profile from the profile page, or ask us to correct anything else.",
        "Withdraw your consent by deleting your account.",
        "If you are unhappy with how we handle your information, you can complain to the data protection authority in your country: in Kenya, the Office of the Data Protection Commissioner; in Tanzania, the Personal Data Protection Commission; in Uganda, the Personal Data Protection Office.",
      ] },
      { title: "Security", body: [
        "Information travels over encrypted connections, and people only see what their role needs. The offline copy the app keeps on your device holds pages only, never your personal information.",
      ] },
    ],
  },
  sw: {
    intro: "Ilani hii inaeleza taarifa ambazo BLECA AI inahifadhi kukuhusu, kwa nini, nani anaweza kuziona, na jinsi unavyoweza kuzipakua au kuzifuta.",
    sections: [
      { title: "Tunachokusanya", body: [
        "Akaunti yako: jina lako na barua pepe yako. Nenosiri lako linashughulikiwa na mtoa huduma wetu wa kuingia (Supabase); sisi hatulioni kamwe.",
        "Wasifu wako wa kujifunza: unachopenda, malengo yako, kiwango chako cha elimu, kiwango chako cha sasa na lugha unayopendelea.",
        "Shughuli zako za kujifunza: kozi unazojiunga nazo, masomo unayokamilisha, majibu na alama za tathmini zako, viwango vya ujuzi wako na ramani yako ya kujifunza.",
        "Maswali yako kwa Mkufunzi wa AI, majibu yake, na kama ulitathmini jibu kuwa lilisaidia (pamoja na maelezo yoyote uliyoongeza).",
        "Ushauri: mshauri wako ni nani, na tarehe na maelezo ya vikao vyako.",
        "Vyeti vyako na arifa tunazokutumia.",
        "Taarifa za kiufundi: ripoti za hitilafu kutoka kwenye programu (bila jina lako wala barua pepe yako) na kumbukumbu za msingi za seva kuhusu kurasa zilizoombwa.",
      ] },
      { title: "Kwa nini tunazitumia", body: [
        "Kubinafsisha masomo yako: wasifu wako na matokeo ya tathmini yako huunda ramani yako, na Mkufunzi wa AI hutumia nyenzo za kozi yako kukujibu.",
        "Kufuatilia maendeleo yako, kukagua majibu yako ya maandishi, kutoa vyeti na kukuunganisha na mshauri.",
        "Kukujulisha kuhusu ukaguzi, ushauri na vyeti, na kuifanya huduma ifanye kazi kwa usalama.",
        "Tunatumia taarifa zako kwa sababu ulikubali ulipoweka wasifu wako wa kujifunza, na kwa sababu tunazihitaji kukupa huduma uliyojiandikisha.",
      ] },
      { title: "Uchakataji wa AI", body: [
        "Ili kuunda ramani yako, kujibu maswali yako kwa Mkufunzi na kusahihisha majibu ya maandishi, tunatuma taarifa husika (swali lako, maelezo ya wasifu au jibu, na sehemu za nyenzo za kozi) kwa huduma ya Gemini ya Google, inayozichakata kwa niaba yetu.",
        "Mapendekezo ya AI hayaamui chochote peke yake: alama zako hukokotolewa na mfumo wetu, na watu hukagua majibu ambayo AI haikuweza kusahihisha.",
      ] },
      { title: "Nani anaweza kuona taarifa zako", body: [
        "Wewe unaweza kuziona zote.",
        "Wakufunzi wa kozi na wasimamizi wanaweza kuona maendeleo yako na majibu ya tathmini ili waendeshe kozi na kukagua kazi yako.",
        "Ili kuboresha kozi, wakufunzi na wasimamizi wanaweza kuona maswali na majibu ya Mkufunzi wa AI kuhusu kozi zao, pamoja na tathmini na maelezo yoyote, lakini si nani aliyeuliza.",
        "Mshauri wako anaweza kuona jina lako, barua pepe yako, malengo yako, unachopenda, idadi ya kozi ulizosoma, na maelezo ya vikao vyenu.",
        "Mtu yeyote unayempa namba ya cheti anaweza kuhakiki kama ni halali. Ataona jina lako, kozi na tarehe.",
        "Watoa huduma huchakata taarifa kwa niaba yetu: Supabase (kuingia na kuhifadhi faili), Google (AI ya Gemini), watoa huduma wetu wa kupangisha mfumo, na, ikiwa zimewashwa, huduma zetu za barua pepe na za kuripoti hitilafu. Wanaruhusiwa kuzitumia kutupa huduma zao tu.",
      ] },
      { title: "Tunazihifadhi kwa muda gani", body: [
        "Tunahifadhi taarifa zako wakati akaunti yako iko wazi. Ukifuta akaunti yako, taarifa zako zinafutwa mara moja.",
        "Kumbukumbu ulizounda kwa ajili ya watu wengine, kama kozi ulizoandika au majibu uliyokagua, hubaki ili wengine waendelee kuzitumia, lakini hazionyeshi jina lako tena. Tunahifadhi kumbukumbu isiyo na jina kwamba akaunti ilifutwa.",
      ] },
      { title: "Haki zako", body: [
        "Kupakua nakala ya taarifa zako, na kufuta akaunti yako, wakati wowote kutoka kwenye ukurasa wa Akaunti.",
        "Kurekebisha wasifu wako wa kujifunza kutoka kwenye ukurasa wa wasifu, au kutuomba turekebishe kitu kingine chochote.",
        "Kuondoa ridhaa yako kwa kufuta akaunti yako.",
        "Ikiwa huridhiki na jinsi tunavyoshughulikia taarifa zako, unaweza kulalamika kwa mamlaka ya ulinzi wa taarifa binafsi katika nchi yako: Kenya, Ofisi ya Kamishna wa Ulinzi wa Data; Tanzania, Tume ya Ulinzi wa Taarifa Binafsi; Uganda, Ofisi ya Ulinzi wa Taarifa Binafsi.",
      ] },
      { title: "Usalama", body: [
        "Taarifa husafiri kupitia miunganisho iliyosimbwa, na watu huona tu kile ambacho jukumu lao linahitaji. Nakala ambayo programu huhifadhi kwenye kifaa chako kwa matumizi bila mtandao ina kurasa tu, kamwe si taarifa zako binafsi.",
      ] },
    ],
  },
};
