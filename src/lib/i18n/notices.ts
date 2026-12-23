import { BookingStatus } from '@/types';
import { AppLanguage } from '@/lib/i18n/language-context';

export function normalizeLanguage(value?: string | null): AppLanguage {
  if (value === 'hi' || value === 'mr' || value === 'kn') return value;
  return 'en';
}

export const LANGUAGE_LABELS: Record<AppLanguage, string> = {
  en: 'English',
  hi: 'हिन्दी (Hindi)',
  mr: 'मराठी (Marathi)',
  kn: 'ಕನ್ನಡ (Kannada)',
};

export const STATUS_NOTICES: Record<
  AppLanguage,
  Record<BookingStatus, { label: string; headline: string; description: string }>
> = {
  en: {
    PENDING: {
      label: 'Pending Review',
      headline: 'Your request is awaiting municipal staff review.',
      description:
        'Pending requests do not block the calendar slot until reviewed and approved by facility staff (typically 1–2 business days).',
    },
    APPROVED: {
      label: 'Approved & Confirmed',
      headline: 'Your booking is confirmed on the facility schedule.',
      description:
        'Present your booking reference number and photo ID upon arrival. Please review payment terms and venue access instructions below.',
    },
    REJECTED: {
      label: 'Declined',
      headline: 'This booking request was not approved.',
      description:
        'Please review the administrative decision notes for details or select an alternative date or venue.',
    },
    CANCELLED: {
      label: 'Cancelled',
      headline: 'This booking has been cancelled.',
      description:
        'The reserved time slot has been released back to the public availability calendar.',
    },
  },
  hi: {
    PENDING: {
      label: 'समीक्षाधीन',
      headline: 'आपका अनुरोध नगर सुविधा स्टाफ की समीक्षा की प्रतीक्षा कर रहा है।',
      description:
        'स्टाफ द्वारा समीक्षा और स्वीकृति मिलने तक लंबित अनुरोध कैलेंडर स्लॉट को ब्लॉक नहीं करते हैं।',
    },
    APPROVED: {
      label: 'स्वीकृत और पुष्ट',
      headline: 'आपकी बुकिंग सुविधा अनुसूची पर पुष्ट हो गई है।',
      description:
        'पहुंचने पर अपना बुकिंग संदर्भ नंबर और फोटो पहचान पत्र प्रस्तुत करें। भुगतान और प्रवेश निर्देश देखें।',
    },
    REJECTED: {
      label: 'अस्वीकृत',
      headline: 'यह बुकिंग अनुरोध स्वीकृत नहीं किया गया।',
      description:
        'विवरण के लिए प्रशासनिक निर्णय नोट्स देखें या कोई अन्य तिथि या हॉल चुनें।',
    },
    CANCELLED: {
      label: 'रद्द',
      headline: 'यह बुकिंग रद्द कर दी गई है।',
      description: 'आरक्षित समय स्लॉट सार्वजनिक उपलब्धता कैलेंडर में वापस जारी कर दिया गया है।',
    },
  },
  mr: {
    PENDING: {
      label: 'पुनरावलोकन प्रलंबित',
      headline: 'तुमची विनंती महापालिका सुविधा कर्मचाऱ्यांच्या पुनरावलोकनाच्या प्रतीक्षेत आहे.',
      description:
        'कर्मचाऱ्यांनी तपासून मंजूर करेपर्यंत प्रलंबित विनंत्या कॅलेंडर स्लॉट अडवत नाहीत.',
    },
    APPROVED: {
      label: 'मंजूर आणि निश्चित',
      headline: 'तुमची बुकिंग सुविधा वेळापत्रकावर निश्चित झाली आहे.',
      description:
        'आल्यावर तुमचा बुकिंग संदर्भ क्रमांक आणि फोटो ओळखपत्र सादर करा. पेमेंट आणि प्रवेश सूचना पहा.',
    },
    REJECTED: {
      label: 'नाकारले',
      headline: 'ही बुकिंग विनंती मंजूर करण्यात आली नाही.',
      description:
        'तपशीलांसाठी प्रशासकीय निर्णय टिपा पहा किंवा दुसरी तारीख किंवा सभागृह निवडा.',
    },
    CANCELLED: {
      label: 'रद्द',
      headline: 'ही बुकिंग रद्द करण्यात आली आहे.',
      description: 'आरक्षित वेळ स्लॉट सार्वजनिक उपलब्धता कॅलेंडरवर पुन्हा खुला करण्यात आला आहे.',
    },
  },
  kn: {
    PENDING: {
      label: 'ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ',
      headline: 'ನಿಮ್ಮ ವಿನಂತಿಯು ನಗರ ಸೌಲಭ್ಯ ಸಿಬ್ಬಂದಿಯ ಪರಿಶೀಲನೆಗಾಗಿ ಕಾಯುತ್ತಿದೆ.',
      description:
        'ಸಿಬ್ಬಂದಿ ಪರಿಶೀಲಿಸಿ ಅನುಮೋದಿಸುವವರೆಗೆ ಬಾಕಿ ಇರುವ ವಿನಂತಿಗಳು ದಿನಾಂಕವನ್ನು ಕಾಯ್ದಿರಿಸುವುದಿಲ್ಲ (ಸಾಮಾನ್ಯವಾಗಿ 1–2 ಕೆಲಸದ ದಿನಗಳು).',
    },
    APPROVED: {
      label: 'ಅನುಮೋದಿತ ಮತ್ತು ದೃಢೀಕೃತ',
      headline: 'ನಿಮ್ಮ ಬುಕಿಂಗ್ ಸೌಲಭ್ಯದ ವೇಳಾಪಟ್ಟಿಯಲ್ಲಿ ದೃಢೀಕರಿಸಲ್ಪಟ್ಟಿದೆ.',
      description:
        'ಆಗಮನದ ಸಮಯದಲ್ಲಿ ನಿಮ್ಮ ಬುಕಿಂಗ್ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ ಮತ್ತು ಗುರುತಿನ ಚೀಟಿಯನ್ನು ತೋರಿಸಿ. ದಯವಿಟ್ಟು ಕೆಳಗಿನ ಪಾವತಿ ಸೂಚನೆಗಳು ಮತ್ತು ಪ್ರವೇಶ ವಿವರಗಳನ್ನು ಗಮನಿಸಿ.',
    },
    REJECTED: {
      label: 'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
      headline: 'ಈ ಬುಕಿಂಗ್ ವಿನಂತಿಯನ್ನು ಅನುಮೋದಿಸಲಾಗಿಲ್ಲ.',
      description:
        'ವಿವರಗಳಿಗಾಗಿ ದಯವಿಟ್ಟು ಆಡಳಿತಾತ್ಮಕ ನಿರ್ಧಾರದ ಟಿಪ್ಪಣಿಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಅಥವಾ ಬೇರೆ ದಿನಾಂಕ ಅಥವಾ ಭವನವನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
    },
    CANCELLED: {
      label: 'ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ',
      headline: 'ಈ ಬುಕಿಂಗ್ ಅನ್ನು ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ.',
      description:
        'ಕಾಯ್ದಿರಿಸಲಾದ ಸಮಯವನ್ನು ಸಾರ್ವಜನಿಕ ಲಭ್ಯತೆಯ ಕ್ಯಾಲೆಂಡರ್‌ಗೆ ಹಿಂತಿರುಗಿಸಲಾಗಿದೆ.',
    },
  },
};

export const PAYMENT_INSTRUCTIONS: Record<
  AppLanguage,
  {
    depositTitle: string;
    requiredDepositLabel: string;
    paymentDeadlineLabel: string;
    deadlinePassedWarning: string;
    paymentTermsSummary: string;
    refundConditionsTitle: string;
    refundConditions: string[];
    payBalanceLabel: string;
    payDepositLabel: string;
  }
> = {
  en: {
    depositTitle: 'Refundable Security Deposit',
    requiredDepositLabel: 'Required Deposit',
    paymentDeadlineLabel: 'Payment Deadline',
    deadlinePassedWarning: 'Deadline passed — pay promptly to avoid cancellation',
    paymentTermsSummary:
      'Settle the rental fee and 25% refundable security deposit (minimum ₹500) before the payment deadline to keep your approved reservation active.',
    refundConditionsTitle: 'Deposit Refund Conditions',
    refundConditions: [
      'Full deposit is refunded after a clean post-event inspection with no property damage.',
      'Pre-existing wear or issues documented at pre-event check-in are excluded from deductions.',
      'Any assessed repair or extra cleaning charges are itemized and deducted before balance return.',
      'Approved cancellations made at least 24 hours before event start receive a full deposit refund.',
    ],
    payBalanceLabel: 'Pay Balance',
    payDepositLabel: 'Pay Deposit',
  },
  hi: {
    depositTitle: 'वापसी योग्य सुरक्षा जमा',
    requiredDepositLabel: 'आवश्यक जमा राशि',
    paymentDeadlineLabel: 'भुगतान की अंतिम तिथि',
    deadlinePassedWarning: 'अंतिम तिथि बीत चुकी है — रद्दीकरण से बचने के लिए तुरंत भुगतान करें',
    paymentTermsSummary:
      'अपनी स्वीकृत बुकिंग को सक्रिय रखने के लिए भुगतान की अंतिम तिथि से पहले किराया शुल्क और 25% वापसी योग्य सुरक्षा जमा (न्यूनतम ₹500) का भुगतान करें।',
    refundConditionsTitle: 'जमा वापसी की शर्तें',
    refundConditions: [
      'कार्यक्रम के बाद बिना किसी क्षति के स्वच्छ निरीक्षण पूर्ण होने पर पूरी जमा राशि वापस कर दी जाती है।',
      'कार्यक्रम पूर्व चेक-इन के समय दर्ज पुरानी क्षति की कटौती नहीं की जाएगी।',
      'किसी भी मरम्मत या अतिरिक्त सफाई शुल्क को सूचीबद्ध करके शेष राशि वापस की जाएगी।',
      'कार्यक्रम शुरू होने से कम से कम 24 घंटे पहले स्वीकृत रद्दीकरण पर पूर्ण जमा वापसी लागू होती है।',
    ],
    payBalanceLabel: 'शेष राशि भुगतान करें',
    payDepositLabel: 'जमा राशि भुगतान करें',
  },
  mr: {
    depositTitle: 'परत करण्यायोग्य सुरक्षा ठेव',
    requiredDepositLabel: 'आवश्यक ठेव रक्कम',
    paymentDeadlineLabel: 'पेमेंटची अंतिम तारीख',
    deadlinePassedWarning: 'अंतिम तारीख उलटली आहे — रद्दीकरण टाळण्यासाठी त्वरित पेमेंट करा',
    paymentTermsSummary:
      'तुमची मंजूर बुकिंग सक्रिय ठेवण्यासाठी पेमेंटच्या अंतिम तारखेपूर्वी भाडे शुल्क आणि 25% परत करण्यायोग्य सुरक्षा ठेव (किमान ₹500) भरा.',
    refundConditionsTitle: 'ठेव परताव्याच्या अटी',
    refundConditions: [
      'कार्यक्रमानंतर कोणत्याही नुकसानीशिवाय स्वच्छ तपासणी पूर्ण झाल्यावर संपूर्ण ठेव परत केली जाते.',
      'कार्यक्रमापूर्वीच्या चेक-इनवेळी नोंदवलेल्या आधीच्या नुकसानीची कपात केली जाणार नाही.',
      'कोणत्याही दुरुस्ती किंवा अतिरिक्त स्वच्छता शुल्काची नोंद करून उर्वरित रक्कम परत केली जाईल.',
      'कार्यक्रम सुरू होण्यापूर्वी किमान 24 तास आधी मंजूर झालेल्या रद्दीकरणावर पूर्ण ठेव परत मिळते.',
    ],
    payBalanceLabel: 'शिल्लक रक्कम भरा',
    payDepositLabel: 'ठेव रक्कम भरा',
  },
  kn: {
    depositTitle: 'ಮರುಪಾವತಿಸಬಹುದಾದ ಭದ್ರತಾ ಠೇವಣಿ',
    requiredDepositLabel: 'ಅಗತ್ಯವಿರುವ ಠೇವಣಿ',
    paymentDeadlineLabel: 'ಪಾವತಿ ಕೊನೆಯ ದಿನಾಂಕ',
    deadlinePassedWarning: 'ಕೊನೆಯ ದಿನಾಂಕ ಮೀರಿದೆ — ರದ್ದತಿಯನ್ನು ತಪ್ಪಿಸಲು ತಕ್ಷಣ ಪಾವತಿಸಿ',
    paymentTermsSummary:
      'ನಿಮ್ಮ ಅನುಮೋದಿತ ಕಾಯ್ದಿರಿಸುವಿಕೆಯನ್ನು ಸಕ್ರಿಯವಾಗಿಡಲು ಪಾವತಿ ಕೊನೆಯ ದಿನಾಂಕದ ಮೊದಲು ಬಾಡಿಗೆ ಶುಲ್ಕ ಮತ್ತು 25% ಮರುಪಾವತಿಸಬಹುದಾದ ಭದ್ರತಾ ಠೇವಣಿಯನ್ನು (ಕನಿಷ್ಠ ₹500) ಪಾವತಿಸಿ.',
    refundConditionsTitle: 'ಠೇವಣಿ ಮರುಪಾವತಿ ನಿಯಮಗಳು',
    refundConditions: [
      'ಕಾರ್ಯಕ್ರಮದ ನಂತರ ಯಾವುದೇ ಹಾನಿಯಿಲ್ಲದೆ ಸ್ವಚ್ಛ ತಪಾಸಣೆ ಪೂರ್ಣಗೊಂಡ ನಂತರ ಸಂಪೂರ್ಣ ಠೇವಣಿಯನ್ನು ಹಿಂತಿರುಗಿಸಲಾಗುತ್ತದೆ.',
      'ಕಾರ್ಯಕ್ರಮ ಪೂರ್ವ ಚೆಕ್-ಇನ್ ಸಮಯದಲ್ಲಿ ದಾಖಲಾದ ಹಳೆಯ ಹಾನಿಗಳನ್ನು ಕಡಿತಗೊಳಿಸಲಾಗುವುದಿಲ್ಲ.',
      'ಯಾವುದೇ ದುರಸ್ತಿ ಅಥವಾ ಹೆಚ್ಚುವರಿ ಸ್ವಚ್ಛತಾ ಶುಲ್ಕಗಳನ್ನು ಪಟ್ಟಿ ಮಾಡಿ ಉಳಿದ ಮೊತ್ತವನ್ನು ಮರುಪಾವತಿಸಲಾಗುತ್ತದೆ.',
      'ಕಾರ್ಯಕ್ರಮ ಪ್ರಾರಂಭಕ್ಕೆ ಕನಿಷ್ಠ 24 ಗಂಟೆಗಳ ಮೊದಲು ಅನುಮೋದಿತ ರದ್ದತಿಗಳಿಗೆ ಸಂಪೂರ್ಣ ಠೇವಣಿ ಮರುಪಾವತಿ ದೊರೆಯುತ್ತದೆ.',
    ],
    payBalanceLabel: 'ಬಾಕಿ ಪಾವತಿಸಿ',
    payDepositLabel: 'ಠೇವಣಿ ಪಾವತಿಸಿ',
  },
};

export const VENUE_POLICY_UI: Record<
  AppLanguage,
  {
    sectionHeading: string;
    policyNote: string;
  }
> = {
  en: {
    sectionHeading: 'Facility Usage Guidelines & Municipal Policies',
    policyNote: 'All bookings are subject to municipal facility guidelines and safety regulations.',
  },
  hi: {
    sectionHeading: 'सुविधा उपयोग दिशानिर्देश और नगर नीतियां',
    policyNote: 'सभी बुकिंग नगर सुविधा दिशानिर्देशों और सुरक्षा नियमों के अधीन हैं।',
  },
  mr: {
    sectionHeading: 'सुविधा वापर मार्गदर्शक तत्त्वे आणि महापालिका धोरणे',
    policyNote: 'सर्व बुकिंग महापालिका सुविधा मार्गदर्शक तत्त्वे आणि सुरक्षा नियमांच्या अधीन आहेत.',
  },
  kn: {
    sectionHeading: 'ಸೌಲಭ್ಯ ಬಳಕೆ ಮಾರ್ಗಸೂಚಿಗಳು ಮತ್ತು ಪುರಸಭೆ ನೀತಿಗಳು',
    policyNote: 'ಎಲ್ಲಾ ಬುಕಿಂಗ್‌ಗಳು ಪುರಸಭೆಯ ಸೌಲಭ್ಯ ಮಾರ್ಗಸೂಚಿಗಳು ಮತ್ತು ಸುರಕ್ಷತಾ ನಿಯಮಗಳಿಗೆ ಒಳಪಟ್ಟಿರುತ್ತವೆ.',
  },
};

const POLICY_TRANSLATIONS_KN: Array<{ pattern: RegExp; kn: string }> = [
  {
    pattern: /quiet hours|10:00\s*PM|10\s*PM/i,
    kn: 'ರಾತ್ರಿ 10:00 ಗಂಟೆಯ ನಂತರ ಪ್ರಮಾಣಿತ ಪುರಸಭೆ ಶಾಂತಿ ಸಮಯ (Quiet Hours) ಅನ್ವಯವಾಗುತ್ತದೆ.',
  },
  {
    pattern: /cleared cleanly|clear.*premises|handover/i,
    kn: 'ನಿಗದಿತ ಹಸ್ತಾಂತರ ಸಮಯದ ಮೊದಲು ಆವರಣವನ್ನು ಸ್ವಚ್ಛವಾಗಿ ತೆರವುಗೊಳಿಸಬೇಕು.',
  },
  {
    pattern: /alcohol|smoking|tobacco/i,
    kn: 'ಸೌಲಭ್ಯದ ಆವರಣದಲ್ಲಿ ಧೂಮಪಾನ ಮತ್ತು ಅನುಮತಿಯಿಲ್ಲದ ಮದ್ಯಪಾನವನ್ನು ಕಟ್ಟುನಿಟ್ಟಾಗಿ ನಿಷೇಧಿಸಲಾಗಿದೆ.',
  },
  {
    pattern: /flame|pyrotechnic|firecracker|candle/i,
    kn: 'ಭವನದ ಒಳಗೆ ತೆರೆದ ಬೆಂಕಿ, ಪಟಾಕಿ ಅಥವಾ ಅಪಾಯಕಾರಿ ವಸ್ತುಗಳನ್ನು ಬಳಸುವಂತಿಲ್ಲ.',
  },
  {
    pattern: /capacity|fire.*code|attendees/i,
    kn: 'ಅಗ್ನಿ ಸುರಕ್ಷತಾ ನಿಯಮಗಳ ಪ್ರಕಾರ ಗರಿಷ್ಠ ಅತಿಥಿಗಳ ಸಾಮರ್ಥ್ಯವನ್ನು ಮೀರುವಂತಿಲ್ಲ.',
  },
  {
    pattern: /deposit|damage|repair/i,
    kn: 'ಕಾರ್ಯಕ್ರಮದ ಸಮಯದಲ್ಲಿ ಉಂಟಾಗುವ ಯಾವುದೇ ಹಾನಿಗೆ ಸಂಘಟಕರು ಜವಾಬ್ದಾರರಾಗಿರುತ್ತಾರೆ ಮತ್ತು ವೆಚ್ಚವನ್ನು ಠೇವಣಿಯಿಂದ ಕಡಿತಗೊಳಿಸಬಹುದು.',
  },
  {
    pattern: /catering|kitchen|waste/i,
    kn: 'ಅಡುಗೆ ಮತ್ತು ತ್ಯಾಜ್ಯವನ್ನು ನಿಗದಿತ ಸ್ಥಳಗಳಲ್ಲಿ ಮಾತ್ರ ವಿಲೇವಾರಿ ಮಾಡಬೇಕು.',
  },
  {
    pattern: /decoration|tape|nail|wall/i,
    kn: 'ಗೋಡೆಗಳು ಅಥವಾ ಸಲಕರಣೆಗಳಿಗೆ ಹಾನಿ ಮಾಡುವ ಮೊಳೆಗಳು ಅಥವಾ ಅಂಟು ವಸ್ತುಗಳನ್ನು ಅಲಂಕಾರಕ್ಕೆ ಬಳಸಬಾರದು.',
  },
];

export function translateVenuePolicy(rule: string, lang: AppLanguage): string {
  if (lang === 'en') return rule;
  for (const entry of POLICY_TRANSLATIONS_KN) {
    if (entry.pattern.test(rule)) {
      return `${entry.kn} (${rule})`;
    }
  }
  return rule;
}

export const SUBMISSION_API_MESSAGES: Record<AppLanguage, string> = {
  en: 'Booking request successfully submitted. It is now queued for municipal facility review.',
  hi: 'बुकिंग अनुरोध सफलतापूर्वक सबमिट हो गया है। यह अब नगर सुविधा समीक्षा के लिए कतारबद्ध है।',
  mr: 'बुकिंग विनंती यशस्वीरित्या सबमिट झाली आहे. ती आता महापालिका सुविधा पुनरावलोकनासाठी रांगेत आहे.',
  kn: 'ಬುಕಿಂಗ್ ವಿನಂತಿಯನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಸಲ್ಲಿಸಲಾಗಿದೆ. ಇದು ಈಗ ನಗರ ಸೌಲಭ್ಯ ಪರಿಶೀಲನೆಗಾಗಿ ಸರದಿಯಲ್ಲಿದೆ.',
};

export type EmailLifecycleEvent = 'SUBMITTED' | 'APPROVED' | 'DECLINED' | 'CHANGES_REQUESTED';

export function getBookingEmailCopy(
  event: EmailLifecycleEvent,
  lang: AppLanguage
): {
  subjectPrefix: string;
  heading: string;
  intro: string;
  badgeText: string;
  helloLabel: string;
  refLabel: string;
  venueLabel: string;
  eventLabel: string;
  dateLabel: string;
  timeLabel: string;
  staffNotesLabel: string;
  viewStatusLabel: string;
  footerLabel: string;
} {
  if (lang === 'kn') {
    const byEvent: Record<
      EmailLifecycleEvent,
      { subjectPrefix: string; heading: string; intro: string; badgeText: string }
    > = {
      SUBMITTED: {
        subjectPrefix: 'ಬುಕಿಂಗ್ ವಿನಂತಿ ಸ್ವೀಕರಿಸಲಾಗಿದೆ',
        heading: 'ನಿಮ್ಮ ಬುಕಿಂಗ್ ವಿನಂತಿಯನ್ನು ಸ್ವೀಕರಿಸಲಾಗಿದೆ',
        intro:
          'ನಿಮ್ಮ ಸಮುದಾಯ ಭವನ ಕಾಯ್ದಿರಿಸುವಿಕೆ ವಿನಂತಿಯನ್ನು ಸಲ್ಲಿಸಿದ್ದಕ್ಕಾಗಿ ಧನ್ಯವಾದಗಳು. ನಿಮ್ಮ ವಿನಂತಿಯು ಪ್ರಸ್ತುತ ಆಡಳಿತಾತ್ಮಕ ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ ಮತ್ತು ಅನುಮೋದನೆಯವರೆಗೆ ದಿನಾಂಕವನ್ನು ಕಾಯ್ದಿರಿಸುವುದಿಲ್ಲ.',
        badgeText: 'ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ',
      },
      APPROVED: {
        subjectPrefix: 'ಬುಕಿಂಗ್ ವಿನಂತಿ ಅನುಮೋದಿಸಲಾಗಿದೆ',
        heading: 'ನಿಮ್ಮ ಬುಕಿಂಗ್ ವಿನಂತಿಯನ್ನು ಅನುಮೋದಿಸಲಾಗಿದೆ',
        intro:
          'ಶುಭ ಸುದ್ದಿ! ನಗರ ಸೌಲಭ್ಯ ಸಿಬ್ಬಂದಿ ನಿಮ್ಮ ಸಮುದಾಯ ಭವನ ಕಾಯ್ದಿರಿಸುವಿಕೆ ವಿನಂತಿಯನ್ನು ಅನುಮೋದಿಸಿದ್ದಾರೆ. ನಿಮ್ಮ ದಿನಾಂಕ ಮತ್ತು ಸಮಯ ಈಗ ದೃಢೀಕರಿಸಲ್ಪಟ್ಟಿದೆ.',
        badgeText: 'ಅನುಮೋದಿತ',
      },
      DECLINED: {
        subjectPrefix: 'ಬುಕಿಂಗ್ ವಿನಂತಿ ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
        heading: 'ನಿಮ್ಮ ಬುಕಿಂಗ್ ವಿನಂತಿಯನ್ನು ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
        intro:
          'ನಗರ ಸೌಲಭ್ಯ ಸಿಬ್ಬಂದಿ ನಿಮ್ಮ ಸಮುದಾಯ ಭವನ ಕಾಯ್ದಿರಿಸುವಿಕೆ ವಿನಂತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ ತಿರಸ್ಕರಿಸಿದ್ದಾರೆ. ವಿವರಗಳಿಗಾಗಿ ಕೆಳಗಿನ ಟಿಪ್ಪಣಿಗಳನ್ನು ನೋಡಿ.',
        badgeText: 'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
      },
      CHANGES_REQUESTED: {
        subjectPrefix: 'ಬುಕಿಂಗ್‌ನಲ್ಲಿ ಬದಲಾವಣೆಗಳನ್ನು ಕೋರಲಾಗಿದೆ',
        heading: 'ಸಿಬ್ಬಂದಿ ನಿಮ್ಮ ಬುಕಿಂಗ್ ವಿನಂತಿಯಲ್ಲಿ ಬದಲಾವಣೆಗಳನ್ನು ಕೋರಿದ್ದಾರೆ',
        intro:
          'ಅಂತಿಮ ನಿರ್ಧಾರ ಕೈಗೊಳ್ಳುವ ಮೊದಲು ನಗರ ಸೌಲಭ್ಯ ಸಿಬ್ಬಂದಿ ಹೆಚ್ಚುವರಿ ವಿವರಗಳು ಅಥವಾ ಬದಲಾವಣೆಗಳನ್ನು ಕೋರಿದ್ದಾರೆ.',
        badgeText: 'ಬದಲಾವಣೆ ಅಗತ್ಯವಿದೆ',
      },
    };
    return {
      ...byEvent[event],
      helloLabel: 'ನಮಸ್ಕಾರ',
      refLabel: 'ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ',
      venueLabel: 'ಭವನ',
      eventLabel: 'ಕಾರ್ಯಕ್ರಮ',
      dateLabel: 'ದಿನಾಂಕ',
      timeLabel: 'ಸಮಯ',
      staffNotesLabel: 'ಸಿಬ್ಬಂದಿ ಟಿಪ್ಪಣಿಗಳು',
      viewStatusLabel: 'ವಿನಂತಿಯ ಸ್ಥಿತಿಯನ್ನು ನೋಡಿ',
      footerLabel: '— CivicSpaces ನಗರ ಸೌಲಭ್ಯಗಳ ವಿಭಾಗ',
    };
  }

  const byEventEn: Record<
    EmailLifecycleEvent,
    { subjectPrefix: string; heading: string; intro: string; badgeText: string }
  > = {
    SUBMITTED: {
      subjectPrefix: 'Booking Request Received',
      heading: 'Your Booking Request Has Been Received',
      intro:
        'Thank you for submitting your community hall reservation request. Your request is currently PENDING administrative review and does not block the date until approved.',
      badgeText: 'PENDING REVIEW',
    },
    APPROVED: {
      subjectPrefix: 'Booking Request Approved',
      heading: 'Your Booking Request Has Been Approved',
      intro:
        'Good news! Municipal facility staff have approved your community hall reservation request. Your date and time slot are now confirmed on the schedule.',
      badgeText: 'APPROVED',
    },
    DECLINED: {
      subjectPrefix: 'Booking Request Declined',
      heading: 'Your Booking Request Was Declined',
      intro:
        'Municipal facility staff have reviewed and declined your community hall reservation request. Please review the staff notes below for details.',
      badgeText: 'DECLINED',
    },
    CHANGES_REQUESTED: {
      subjectPrefix: 'Changes Requested for Booking',
      heading: 'Staff Requested Changes to Your Booking Request',
      intro:
        'Municipal facility staff have reviewed your request and asked for changes or additional details before a final decision can be made.',
      badgeText: 'CHANGES REQUESTED',
    },
  };

  return {
    ...byEventEn[event],
    helloLabel: 'Hello',
    refLabel: 'Request Reference',
    venueLabel: 'Venue',
    eventLabel: 'Event',
    dateLabel: 'Date',
    timeLabel: 'Time',
    staffNotesLabel: 'Staff Notes',
    viewStatusLabel: 'View Request Status',
    footerLabel: '— CivicSpaces Municipal Facilities Division',
  };
}
