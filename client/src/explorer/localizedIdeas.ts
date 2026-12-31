import type { Language } from './ScriptLanguage';
type Translation = [title: string, opening: string, body: string, ending: string];
const scripts: Record<string, Record<Exclude<Language, 'English'>, Translation>> = {
  'one-room': {
    Hindi: [
      'एक कमरा, तीन फ़िल्मी अंदाज़',
      'तीनों दृश्य इसी कोने में फ़िल्माए गए हैं। कैमरा एक बार भी नहीं हिला।',
      'पहले खिड़की की तरफ़ मुँह करें और रोशनी को मुलायम बनाने के लिए सफ़ेद चादर टाँगें। अब थोड़ा मुड़ें और खिड़की के सामने गहरे रंग की जैकेट टाँगें। देखिए, परछाई कितनी गहरी हो गई। तीसरे दृश्य के लिए पर्दे बंद करके मेज़ के लैंप की रोशनी पीछे की दीवार पर डालें।',
      'अब तीनों दृश्य एक साथ देखिए। किसी रहस्यमयी कहानी के लिए आप किसे चुनेंगे?',
    ],
    Hinglish: [
      'Ek room, teen cinematic looks',
      'Ye teeno shots isi corner mein liye hain. Camera ek baar bhi nahi hila.',
      'Pehle window ki taraf face karo aur light soft karne ke liye ek white bedsheet lagao. Ab side mein mudo aur window ke opposite ek dark jacket taang do. Shadows ka difference dekha? Last look ke liye curtains band karo aur desk lamp ki light peeche wali wall se bounce karao.',
      'Teeno shots back to back dekho. Mystery scene ke liye kaunsa pick karoge?',
    ],
  },
  'no-scroll': {
    Hindi: [
      'एक सुबह बिना स्क्रॉल किए',
      'अगर फ़ोन की फ़ीड न खोलें तो सुबह का पहला घंटा कैसे बीतेगा?',
      'आज रात फ़ोन बिस्तर से दूर रखिए और उसके ऊपर एक नोटबुक रख दीजिए। सुबह जब भी फ़ोन उठाने का मन हो, उसकी वजह लिखिए। ज़रूरी कॉल आने दीजिए। एक घंटे बाद सूची को दो हिस्सों में बाँटिए। क्या ज़रूरी था और क्या सिर्फ़ आदत थी?',
      'आप सबसे पहले कौन सा ऐप खोलेंगे?',
    ],
    Hinglish: [
      'Ek subah bina scroll kiye',
      'Agar feed na kholo, toh subah ka pehla hour kaise beetega?',
      'Aaj raat phone bed se door rakho aur uske upar ek notebook. Kal subah jab bhi phone uthane ka mann kare, reason likh lo. Emergency calls on rakho. Ek ghante baad list ko do parts mein baanto. Kya zaroori tha aur kya bas habit thi?',
      'Sabse pehle kaunsa app khologe?',
    ],
  },
  sound: {
    Hindi: [
      'क्या आप महँगा माइक पहचान सकते हैं?',
      'एक आवाज़ फ़ोन से रिकॉर्ड की गई है और दूसरी स्टूडियो के माइक से। आँखें बंद करके चुनिए, ए या बी।',
      'दोनों में एक ही दूरी से वही वाक्य बोलिए। सुनाते समय आवाज़ का स्तर बराबर रखिए। शब्दों के अंत पर ध्यान दीजिए। क्या बोलना रुकने के बाद कमरे की गूँज सुनाई दे रही है? अब नाम देखकर फिर से सुनिए।',
      'कीमत देखकर आपकी पसंद बदली क्या?',
    ],
    Hinglish: [
      'Mehenga mic pehchaan paoge?',
      'Ek clip phone se record hui hai, doosri studio mic se. Aankhein band karo aur choose karo, A ya B.',
      'Same distance se same line bolo. Playback volume bhi match kar lo. Ab har word ke end pe dhyaan do. Awaaz rukte hi room ki echo sunai di? Ab screen pe mic ke naam ke saath dono clips phir suno.',
      'Price dekh ke tumhari choice badli kya?',
    ],
  },
  'tiny-game': {
    Hindi: [
      'सिर्फ़ एक बटन से खेल बनाइए',
      'क्या एक बटन वाला खेल इतना मज़ेदार हो सकता है कि आप उसे दोबारा खेलें?',
      'पर्दे पर एक बिंदु चलाइए। बटन दबाते ही उसकी दिशा बदल जाए। आसान लगा? अब एक ऐसा निशाना जोड़िए जो छोटा होता जाए। जितनी देर रुकेंगे उतने ज़्यादा अंक मिलेंगे, लेकिन एक पल की देरी और खेल ख़त्म।',
      'बिना नियम बताए किसी दोस्त को खेलने दीजिए। वो पहले क्या करता है? दूसरा बटन मिले तो आप क्या जोड़ेंगे?',
    ],
    Hinglish: [
      'Sirf ek button se game banao',
      'Kya ek button wala game itna fun ho sakta hai ki tum dobara khelo?',
      'Screen pe ek moving dot se shuru karo. Tap karte hi direction reverse. Easy laga? Ab ek target add karo jo dheere dheere chhota hota jaaye. Jitna wait karoge utne points, par ek late tap aur game over.',
      'Bina rules bataye kisi dost ko khelne do. Dekho woh pehle kya try karta hai. Doosra button mile toh kya add karoge?',
    ],
  },
  recipe: {
    Hindi: [
      'बचे चावल से बनाइए कुरकुरे टुकड़े',
      'ये करारी आवाज़ सुनिए। इसके लिए बस थोड़ा सब्र चाहिए।',
      'हल्का तेल लगे तवे पर फ्रिज में रखे पके चावल पतली परत में दबाकर फैलाएँ। किनारे सुनहरे होने तक न हिलाएँ। छोटे हिस्सों में पलटें और पूरी तरह गरम करें। अब चौकोर टुकड़े काटें, ऊपर अपनी पसंद की चटनी डालें और नींबू निचोड़ें।',
      'आपको ऊपर से क्या पसंद है, तीखा या मीठा?',
    ],
    Hinglish: [
      'Bache hue rice se crispy bites',
      'Ye crunch suno. Iska secret hai thoda sa patience.',
      'Pan pe halka sa oil lagao aur fridge mein rakhe cooked rice ko thin layer mein press karo. Edges golden hone tak mat hilao. Chhote sections mein flip karo aur andar tak garam hone do. Ab squares kaato, favourite chutney daalo aur thoda nimbu squeeze karo.',
      'Topping spicy rakhoge ya sweet?',
    ],
  },
  memory: {
    Hindi: [
      'नोट्स जाने-पहचाने लगते हैं, फिर याद क्यों नहीं आते?',
      'एक छोटा सा प्रयोग करें। नोट्स बंद करके आख़िरी पढ़ी हुई बात एक वाक्य में समझाएँ।',
      'पन्ने पर उत्तर पहचानना और बिना इशारे के उसे याद करना दो अलग बातें हैं। खाली पन्ने पर याद आई बातें लिखिए। अब नोट्स खोलिए और जो छूट गया उसे दूसरे रंग से भरिए।',
      'कल दूसरे रंग से शुरुआत कीजिए। कौन सी बात सबसे पहले याद आई?',
    ],
    Hinglish: [
      'Notes familiar hain, phir yaad kyun nahi aate?',
      'Ek quick test karo. Notes band karke last topic ko ek line mein samjhao.',
      'Page pe answer pehchaan lena aur bina hint ke yaad karna alag skills hain. Blank page lo aur jo yaad hai uska sketch banao. Ab notes kholo aur jo miss hua use doosre colour se fill karo.',
      'Kal doosre colour se start karna. Sabse pehle kya yaad aaya?',
    ],
  },
  street: {
    Hindi: [
      'गली के नाम में छिपी कहानी',
      'रोज़ जिस गली से गुज़रते हैं, उसके नाम का बोर्ड देखिए। ये नाम किसने रखा होगा?',
      'स्थानीय पुस्तकालय में सबसे पुराना नक्शा ढूँढ़िए। आज की गली से उसकी तुलना कीजिए। कोई बदला हुआ नाम चुनिए, पुराने अख़बार में तारीख़ जाँचिए और किसी पुराने निवासी से उनकी यादें पूछिए।',
      'उसी रास्ते पर फिर चलिए। ऐसी कौन सी चीज़ें हैं जिन्हें हम रोज़ देखकर भी अनदेखा कर देते हैं?',
    ],
    Hinglish: [
      'Ek street sign ke peeche ki kahaani',
      'Roz jis gali se guzarte ho, uska sign dekha hai? Ye naam kisne rakha hoga?',
      'Local library mein sabse purana map dhoondo. Aaj ki street se compare karo. Ek aisa naam pick karo jo badal gaya ho. Purane newspaper se date check karo aur kisi purane resident se unki memories poochho.',
      'Ab usi route pe phir chalo. Aur kya hai jo roz dekh kar bhi miss kar dete hain?',
    ],
  },
  design: {
    Hindi: [
      'दो थंबनेल, चुनने के लिए एक सेकंड',
      'आपके पास एक सेकंड है। किस वीडियो पर क्लिक करेंगे?',
      'दोनों में तस्वीर एक ही है। पहले में पीछे के रंगों के बीच शीर्षक पढ़ना मुश्किल है। दूसरे में एक चीज़ पूरे फ़्रेम में दिखती है और तीन शब्द एक सवाल उठाते हैं। दोनों को फ़ोन की सूचना जितना छोटा कीजिए। अब क्या पढ़ पा रहे हैं?',
      'ए या बी चुनिए और बताइए कि सबसे पहले नज़र किस पर गई।',
    ],
    Hinglish: [
      'Do thumbnails, bas ek second',
      'Tumhare paas ek second hai. Kis video pe click karoge?',
      'Dono mein same photo hai. Pehle mein background ki wajah se title padhna mushkil hai. Doosre mein ek object poora frame leta hai aur teen words curiosity jagate hain. Ab dono ko phone notification jitna chhota karo. Kya abhi bhi padh pa rahe ho?',
      'A ya B vote karo aur batao sabse pehle kya notice kiya.',
    ],
  },
};
export function localized<T extends { slug: string; title: string; text: string }>(
  idea: T,
  language: Language,
) {
  if (language === 'English' || !scripts[idea.slug]) return idea;
  const [title, ...lines] = scripts[idea.slug][language];
  return { ...idea, title, text: lines.join('\n\n') };
}
