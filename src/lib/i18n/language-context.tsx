'use client';

import * as React from 'react';

export type AppLanguage = 'en' | 'hi' | 'mr' | 'kn';

const LOCALE_MAP: Record<AppLanguage, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
  kn: 'kn-IN',
};

const TRANSLATIONS = {
  en: {
    overview: 'Overview',
    browseHalls: 'Browse Halls',
    reviewProcess: 'Review Process',
    trackRequest: 'Track Request',
    myRequests: 'My Requests',
    staffPortal: 'Staff Portal',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    skipToContent: 'Skip to main content',
    portalTagline: 'Community Hall Booking & Management',
    bannerNotice: 'Official Municipal Facilities Portal — Public Community Venue Reservations',
    helpSupport: 'Help & Support',
    // Forms & Booking
    formEventName: 'Event Name',
    formEventType: 'Event Type',
    formExpectedGuests: 'Expected Attendance',
    formSubmitRequest: 'Submit Booking Request',
    // Hall Assistant
    assistantTitle: 'Hall Assistant',
    assistantWelcome:
      'Hello! I can help you find halls, check availability, and understand the booking process.',
    assistantPlaceholder: 'Ask about halls, availability, or booking status...',
    assistantSend: 'Send',
    assistantClear: 'Clear chat',
    assistantSuggested: 'Suggested questions',
    assistantSuggestRecommend: 'Recommend a hall for my event',
    assistantSuggestBook: 'How do I book a hall?',
    assistantSuggestAvail: 'Check hall availability',
    assistantSuggestHalls: 'View available halls',
    assistantSuggestStatus: 'How do I check my booking status?',
    // How It Works
    howEyebrow: 'Reservation Workflow',
    howTitle: 'How Community Hall Booking Works',
    howSubtitle:
      'Browse active community halls, verify open dates, sign in, and submit a reservation request for municipal review. Every new request starts as PENDING review — it is not confirmed until approved by an administrator.',
    howViewBookings: 'View my bookings',
    howStepsHeading: 'Step-by-step booking process',
    howStepsSubheading:
      'Each request follows these six steps from browsing to confirmed reservation.',
    howStep1Title: 'Browse active halls',
    howStep1Summary:
      'Explore published community halls without signing in. Filter by location, capacity, amenities, and accessibility features.',
    howStep2Title: 'Choose a date and time',
    howStep2Summary:
      'Open a hall to inspect its operating hours and check live slot availability against approved bookings and scheduled maintenance.',
    howStep3Title: 'Register or sign in',
    howStep3Summary:
      'If you are signed out when starting a booking, your selected hall, date, time, and entered details are saved while you sign in or register.',
    howStep4Title: 'Submit your request',
    howStep4Summary:
      'Complete event type, expected attendance, contact details, and optional notes. Your request is created in PENDING review status.',
    howStep5Title: 'Wait for administrator review',
    howStep5Summary:
      'Municipal staff check hall availability and capacity rules before approving or declining your request.',
    howStep6Title: 'Track your booking status',
    howStep6Summary:
      'Follow review updates, view venue access instructions, download your QR booking pass, and manage event planning in My Requests.',
    howStatusHeading: 'Booking statuses explained',
    howClosingTitle: 'Ready to check a hall and submit a request?',
  },
  hi: {
    overview: 'मुख्य पृष्ठ',
    browseHalls: 'हॉल देखें',
    reviewProcess: 'समीक्षा प्रक्रिया',
    trackRequest: 'अनुरोध ट्रैक करें',
    myRequests: 'मेरे अनुरोध',
    staffPortal: 'स्टाफ पोर्टल',
    signIn: 'साइन इन',
    signOut: 'साइन आउट',
    skipToContent: 'मुख्य सामग्री पर जाएं',
    portalTagline: 'सामुदायिक हॉल बुकिंग और प्रबंधन',
    bannerNotice: 'आधिकारिक नगर सुविधा पोर्टल — सार्वजनिक सामुदायिक हॉल आरक्षण',
    helpSupport: 'सहायता और समर्थन',
    // Forms & Booking
    formEventName: 'कार्यक्रम का नाम',
    formEventType: 'कार्यक्रम का प्रकार',
    formExpectedGuests: 'अपेक्षित अतिथि संख्या',
    formSubmitRequest: 'बुकिंग अनुरोध सबमिट करें',
    // Hall Assistant
    assistantTitle: 'हॉल सहायक',
    assistantWelcome:
      'नमस्ते! मैं आपको हॉल खोजने, उपलब्धता जांचने और बुकिंग प्रक्रिया समझने में मदद कर सकता हूँ।',
    assistantPlaceholder: 'हॉल, उपलब्धता या बुकिंग स्थिति के बारे में पूछें...',
    assistantSend: 'भेजें',
    assistantClear: 'चैट साफ़ करें',
    assistantSuggested: 'सुझाए गए प्रश्न',
    assistantSuggestRecommend: 'मेरे कार्यक्रम के लिए हॉल सुझाएं',
    assistantSuggestBook: 'मैं हॉल कैसे बुक करूँ?',
    assistantSuggestAvail: 'हॉल की उपलब्धता जांचें',
    assistantSuggestHalls: 'उपलब्ध हॉल देखें',
    assistantSuggestStatus: 'अपनी बुकिंग स्थिति कैसे देखें?',
    // How It Works
    howEyebrow: 'आरक्षण कार्यप्रणाली',
    howTitle: 'सामुदायिक हॉल बुकिंग कैसे काम करती है',
    howSubtitle:
      'सक्रिय सामुदायिक हॉल ब्राउज़ करें, खाली तिथियाँ जांचें, साइन इन करें और नगर समीक्षा के लिए अनुरोध सबमिट करें। प्रत्येक नया अनुरोध समीक्षाधीन (PENDING) स्थिति में शुरू होता है — व्यवस्थापक की स्वीकृति के बाद ही पुष्टि होती है।',
    howViewBookings: 'मेरी बुकिंग देखें',
    howStepsHeading: 'चरण-दर-चरण बुकिंग प्रक्रिया',
    howStepsSubheading:
      'प्रत्येक अनुरोध ब्राउज़ करने से लेकर पुष्ट आरक्षण तक इन छह चरणों का पालन करता है।',
    howStep1Title: 'सक्रिय हॉल ब्राउज़ करें',
    howStep1Summary:
      'बिना साइन इन किए प्रकाशित सामुदायिक हॉल देखें। स्थान, क्षमता, सुविधाओं और सुगम्यता के आधार पर फ़िल्टर करें।',
    howStep2Title: 'तिथि और समय चुनें',
    howStep2Summary:
      'हॉल खोलें, संचालन समय देखें और स्वीकृत बुकिंग व रखरखाव के अनुसार लाइव उपलब्धता जांचें।',
    howStep3Title: 'पंजीकरण या साइन इन करें',
    howStep3Summary:
      'बुकिंग शुरू करते समय यदि आप साइन आउट हैं, तो आपका चयनित हॉल, तिथि और विवरण साइन इन के दौरान सुरक्षित रहते हैं।',
    howStep4Title: 'अपना अनुरोध सबमिट करें',
    howStep4Summary:
      'कार्यक्रम प्रकार, अपेक्षित उपस्थिति और संपर्क विवरण भरें। आपका अनुरोध समीक्षाधीन (PENDING) स्थिति में बनाया जाता है।',
    howStep5Title: 'व्यवस्थापक समीक्षा की प्रतीक्षा करें',
    howStep5Summary:
      'नगर स्टाफ अनुरोध को स्वीकृत या अस्वीकृत करने से पहले उपलब्धता और क्षमता नियमों की जांच करता है।',
    howStep6Title: 'अपनी बुकिंग स्थिति ट्रैक करें',
    howStep6Summary:
      'मेरे अनुरोध में समीक्षा अपडेट देखें, प्रवेश निर्देश पढ़ें, QR पास डाउनलोड करें और कार्यक्रम योजना प्रबंधित करें।',
    howStatusHeading: 'बुकिंग स्थितियों का विवरण',
    howClosingTitle: 'हॉल जांचने और अनुरोध सबमिट करने के लिए तैयार हैं?',
  },
  mr: {
    overview: 'मुख्यपृष्ठ',
    browseHalls: 'हॉल पहा',
    reviewProcess: 'पुनरावलोकन प्रक्रिया',
    trackRequest: 'विनंती ट्रॅक करा',
    myRequests: 'माझ्या विनंत्या',
    staffPortal: 'स्टाफ पोर्टल',
    signIn: 'साइन इन',
    signOut: 'साइन आउट',
    skipToContent: 'मुख्य मजकुराकडे जा',
    portalTagline: 'सामुदायिक हॉल बुकिंग आणि व्यवस्थापन',
    bannerNotice: 'अधिकृत महानगर सुविधा पोर्टल — सार्वजनिक सामुदायिक सभागृह आरक्षण',
    helpSupport: 'मदत आणि सहाय्य',
    // Forms & Booking
    formEventName: 'कार्यक्रमाचे नाव',
    formEventType: 'कार्यक्रमाचा प्रकार',
    formExpectedGuests: 'अपेक्षित पाहुणे संख्या',
    formSubmitRequest: 'बुकिंग विनंती सबमिट करा',
    // Hall Assistant
    assistantTitle: 'हॉल सहाय्यक',
    assistantWelcome:
      'नमस्कार! मी तुम्हाला हॉल शोधण्यात, उपलब्धता तपासण्यात आणि बुकिंग प्रक्रिया समजून घेण्यात मदत करू शकतो.',
    assistantPlaceholder: 'हॉल, उपलब्धता किंवा बुकिंग स्थितीबद्दल विचारा...',
    assistantSend: 'पाठवा',
    assistantClear: 'चॅट साफ करा',
    assistantSuggested: 'सुचवलेले प्रश्न',
    assistantSuggestRecommend: 'माझ्या कार्यक्रमासाठी हॉल सुचवा',
    assistantSuggestBook: 'मी हॉल कसा बुक करू?',
    assistantSuggestAvail: 'हॉलची उपलब्धता तपासा',
    assistantSuggestHalls: 'उपलब्ध हॉल पहा',
    assistantSuggestStatus: 'माझ्या बुकिंगची स्थिती कशी तपासावी?',
    // How It Works
    howEyebrow: 'आरक्षण कार्यपद्धती',
    howTitle: 'सामुदायिक हॉल बुकिंग कशी कार्य करते',
    howSubtitle:
      'सक्रिय सामुदायिक हॉल ब्राउझ करा, रिक्त तारखा तपासा, साइन इन करा आणि महापालिका पुनरावलोकनासाठी विनंती सबमिट करा. प्रत्येक नवीन विनंती प्रलंबित (PENDING) स्थितीत सुरू होते — प्रशासकाच्या मंजुरीनंतरच ती निश्चित होते.',
    howViewBookings: 'माझी बुकिंग पहा',
    howStepsHeading: 'टप्प्याटप्प्याने बुकिंग प्रक्रिया',
    howStepsSubheading:
      'प्रत्येक विनंती ब्राउझिंगपासून निश्चित आरक्षणापर्यंत या सहा टप्प्यांचे पालन करते.',
    howStep1Title: 'सक्रिय हॉल ब्राउझ करा',
    howStep1Summary:
      'साइन इन न करता प्रकाशित सामुदायिक हॉल पहा. ठिकाण, क्षमता, सुविधा आणि सुलभतेनुसार फिल्टर करा.',
    howStep2Title: 'तारीख आणि वेळ निवडा',
    howStep2Summary:
      'हॉलचे कामकाजाचे तास पहा आणि मंजूर बुकिंग व देखभालीच्या वेळेनुसार थेट उपलब्धता तपासा.',
    howStep3Title: 'नोंदणी किंवा साइन इन करा',
    howStep3Summary:
      'बुकिंग सुरू करताना तुम्ही साइन आउट असाल, तर साइन इन करताना तुमचा निवडलेला हॉल, तारीख आणि तपशील जतन राहतात.',
    howStep4Title: 'तुमची विनंती सबमिट करा',
    howStep4Summary:
      'कार्यक्रमाचा प्रकार, अपेक्षित उपस्थिती आणि संपर्क तपशील भरा. तुमची विनंती प्रलंबित (PENDING) स्थितीत नोंदवली जाते.',
    howStep5Title: 'प्रशासकाच्या पुनरावलोकनाची प्रतीक्षा करा',
    howStep5Summary:
      'मंजूर किंवा नाकारण्यापूर्वी कर्मचारी उपलब्धता आणि क्षमता नियमांची तपासणी करतात.',
    howStep6Title: 'तुमच्या बुकिंगची स्थिती ट्रॅक करा',
    howStep6Summary:
      'माझ्या विनंत्यांमध्ये स्थिती तपासा, प्रवेश सूचना पहा, QR पास डाउनलोड करा आणि कार्यक्रम नियोजन करा.',
    howStatusHeading: 'बुकिंग स्थितींचे स्पष्टीकरण',
    howClosingTitle: 'हॉल तपासण्यासाठी आणि विनंती सबमिट करण्यासाठी तयार आहात?',
  },
  kn: {
    overview: 'ಮುಖಪುಟ',
    browseHalls: 'ಭವನಗಳನ್ನು ಹುಡುಕಿ',
    reviewProcess: 'ಪರಿಶೀಲನಾ ಪ್ರಕ್ರಿಯೆ',
    trackRequest: 'ವಿನಂತಿ ಟ್ರ್ಯಾಕ್ ಮಾಡಿ',
    myRequests: 'ನನ್ನ ವಿನಂತಿಗಳು',
    staffPortal: 'ಸಿಬ್ಬಂದಿ ಪೋರ್ಟಲ್',
    signIn: 'ಸೈನ್ ಇನ್',
    signOut: 'ಸೈನ್ ಔಟ್',
    skipToContent: 'ಮುಖ್ಯ ವಿಷಯಕ್ಕೆ ಹೋಗಿ',
    portalTagline: 'ಸಮುದಾಯ ಭವನ ಬುಕಿಂಗ್ ಮತ್ತು ನಿರ್ವಹಣೆ',
    bannerNotice: 'ಅಧಿಕೃತ ನಗರ ಸೌಲಭ್ಯಗಳ ಪೋರ್ಟಲ್ — ಸಾರ್ವಜನಿಕ ಸಮುದಾಯ ಭವನ ಕಾಯ್ದಿರಿಸುವಿಕೆ',
    helpSupport: 'ಸಹಾಯ ಮತ್ತು ಬೆಂಬಲ',
    formEventName: 'ಕಾರ್ಯಕ್ರಮದ ಹೆಸರು',
    formEventType: 'ಕಾರ್ಯಕ್ರಮದ ಪ್ರಕಾರ',
    formExpectedGuests: 'ನಿರೀಕ್ಷಿತ ಅತಿಥಿಗಳು',
    formSubmitRequest: 'ಬುಕಿಂಗ್ ವಿನಂತಿ ಸಲ್ಲಿಸಿ',
    assistantTitle: 'ಹಾಲ್ ಸಹಾಯಕ',
    assistantWelcome:
      'ನಮಸ್ಕಾರ! ಭವನಗಳನ್ನು ಹುಡುಕಲು, ಲಭ್ಯತೆಯನ್ನು ಪರಿಶೀಲಿಸಲು ಮತ್ತು ಬುಕಿಂಗ್ ಪ್ರಕ್ರಿಯೆಯನ್ನು ತಿಳಿಯಲು ನಾನು ಸಹಾಯ ಮಾಡಬಲ್ಲೆ.',
    assistantPlaceholder: 'ಭವನಗಳು, ಲಭ್ಯತೆ ಅಥವಾ ಬುಕಿಂಗ್ ಸ್ಥಿತಿಯ ಬಗ್ಗೆ ಕೇಳಿ...',
    assistantSend: 'ಕಳುಹಿಸಿ',
    assistantClear: 'ಚಾಟ್ ಅಳಿಸಿ',
    assistantSuggested: 'ಸೂಚಿಸಲಾದ ಪ್ರಶ್ನೆಗಳು',
    assistantSuggestRecommend: 'ನನ್ನ ಕಾರ್ಯಕ್ರಮಕ್ಕೆ ಭವನವನ್ನು ಶಿಫಾರಸು ಮಾಡಿ',
    assistantSuggestBook: 'ಭವನವನ್ನು ಹೇಗೆ ಬುಕ್ ಮಾಡುವುದು?',
    assistantSuggestAvail: 'ಭವನದ ಲಭ್ಯತೆ ಪರಿಶೀಲಿಸಿ',
    assistantSuggestHalls: 'ಲಭ್ಯವಿರುವ ಭವನಗಳನ್ನು ನೋಡಿ',
    assistantSuggestStatus: 'ನನ್ನ ಬುಕಿಂಗ್ ಸ್ಥಿತಿಯನ್ನು ಹೇಗೆ ಪರಿಶೀಲಿಸುವುದು?',
    howEyebrow: 'ಕಾಯ್ದಿರಿಸುವಿಕೆ ಪ್ರಕ್ರಿಯೆ',
    howTitle: 'ಸಮುದಾಯ ಭವನ ಬುಕಿಂಗ್ ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ',
    howSubtitle:
      'ಸಕ್ರಿಯ ಭವನಗಳನ್ನು ಹುಡುಕಿ, ದಿನಾಂಕಗಳನ್ನು ಪರಿಶೀಲಿಸಿ, ಸೈನ್ ಇನ್ ಮಾಡಿ ಮತ್ತು ಪರಿಶೀಲನೆಗಾಗಿ ವಿನಂತಿಯನ್ನು ಸಲ್ಲಿಸಿ. ಪ್ರತಿಯೊಂದು ಹೊಸ ವಿನಂತಿಯೂ ಪರಿಶೀಲನೆ ಬಾಕಿ (PENDING) ಸ್ಥಿತಿಯಲ್ಲಿ ಪ್ರಾರಂಭವಾಗುತ್ತದೆ.',
    howViewBookings: 'ನನ್ನ ಬುಕಿಂಗ್‌ಗಳನ್ನು ನೋಡಿ',
    howStepsHeading: 'ಹಂತ-ಹಂತದ ಬುಕಿಂಗ್ ಪ್ರಕ್ರಿಯೆ',
    howStepsSubheading:
      'ಪ್ರತಿಯೊಂದು ವಿನಂತಿಯೂ ಹುಡುಕಾಟದಿಂದ ದೃಢೀಕರಣದವರೆಗೆ ಈ ಆರು ಹಂತಗಳನ್ನು ಅನುಸರಿಸುತ್ತದೆ.',
    howStep1Title: 'ಸಕ್ರಿಯ ಭವನಗಳನ್ನು ಹುಡುಕಿ',
    howStep1Summary:
      'ಸೈನ್ ಇನ್ ಮಾಡದೆಯೇ ಪ್ರಕಟಿತ ಭವನಗಳನ್ನು ನೋಡಿ. ಸ್ಥಳ, ಸಾಮರ್ಥ್ಯ ಮತ್ತು ಸೌಲಭ್ಯಗಳ ಪ್ರಕಾರ ಫಿಲ್ಟರ್ ಮಾಡಿ.',
    howStep2Title: 'ದಿನಾಂಕ ಮತ್ತು ಸಮಯವನ್ನು ಆಯ್ಕೆಮಾಡಿ',
    howStep2Summary:
      'ಭವನದ ಕಾರ್ಯಾಚರಣೆಯ ಸಮಯ ಮತ್ತು ನೈಜ ಲಭ್ಯತೆಯನ್ನು ಪರಿಶೀಲಿಸಿ.',
    howStep3Title: 'ನೋಂದಣಿ ಅಥವಾ ಸೈನ್ ಇನ್ ಮಾಡಿ',
    howStep3Summary:
      'ಸೈನ್ ಇನ್ ಮಾಡುವಾಗ ನಿಮ್ಮ ಆಯ್ಕೆಯ ಭವನ ಮತ್ತು ದಿನಾಂಕದ ವಿವರಗಳು ಸುರಕ್ಷಿತವಾಗಿರುತ್ತವೆ.',
    howStep4Title: 'ನಿಮ್ಮ ವಿನಂತಿಯನ್ನು ಸಲ್ಲಿಸಿ',
    howStep4Summary:
      'ಕಾರ್ಯಕ್ರಮದ ವಿವರಗಳನ್ನು ಭರ್ತಿ ಮಾಡಿ. ನಿಮ್ಮ ವಿನಂತಿ PENDING ಸ್ಥಿತಿಯಲ್ಲಿ ದಾಖಲಾಗುತ್ತದೆ.',
    howStep5Title: 'ಆಡಳಿತಾತ್ಮಕ ಪರಿಶೀಲನೆಗಾಗಿ ನಿರೀಕ್ಷಿಸಿ',
    howStep5Summary:
      'ಅನುಮೋದಿಸುವ ಅಥವಾ ತಿರಸ್ಕರಿಸುವ ಮೊದಲು ಸಿಬ್ಬಂದಿ ಲಭ್ಯತೆ ಮತ್ತು ನಿಯಮಗಳನ್ನು ಪರಿಶೀಲಿಸುತ್ತಾರೆ.',
    howStep6Title: 'ನಿಮ್ಮ ಬುಕಿಂಗ್ ಸ್ಥಿತಿಯನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ',
    howStep6Summary:
      'ನನ್ನ ವಿನಂತಿಗಳಲ್ಲಿ ಸ್ಥಿತಿ ನವೀಕರಣಗಳು, QR ಪಾಸ್ ಮತ್ತು ಪ್ರವೇಶ ಸೂಚನೆಗಳನ್ನು ನೋಡಿ.',
    howStatusHeading: 'ಬುಕಿಂಗ್ ಸ್ಥಿತಿಗಳ ವಿವರಣೆ',
    howClosingTitle: 'ಭವನವನ್ನು ಪರಿಶೀಲಿಸಿ ವಿನಂತಿ ಸಲ್ಲಿಸಲು ಸಿದ್ಧರಿದ್ದೀರಾ?',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.en;

export function formatLocaleDate(dateInput: string | Date, lang: AppLanguage): string {
  const dt = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(dt.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat(LOCALE_MAP[lang] || 'en-IN', {
    dateStyle: 'medium',
  }).format(dt);
}

export function formatLocaleNumber(value: number, lang: AppLanguage): string {
  return new Intl.NumberFormat(LOCALE_MAP[lang] || 'en-IN').format(value);
}

export function formatLocaleCurrency(value: number, lang: AppLanguage): string {
  return new Intl.NumberFormat(LOCALE_MAP[lang] || 'en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
}

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = React.createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (key) => TRANSLATIONS.en[key],
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = React.useState<AppLanguage>('en');

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem('civicspaces_lang');
      if (saved === 'en' || saved === 'hi' || saved === 'mr' || saved === 'kn') {
        Promise.resolve().then(() => {
          setLangState(saved);
          document.documentElement.lang = saved;
        });
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setLang = React.useCallback((next: AppLanguage) => {
    setLangState(next);
    try {
      window.localStorage.setItem('civicspaces_lang', next);
      document.cookie = `civicspaces_lang=${next}; path=/; max-age=31536000; SameSite=Lax`;
      document.documentElement.lang = next;
    } catch {
      // Ignore storage errors
    }
  }, []);

  const t = React.useCallback(
    (key: TranslationKey) => TRANSLATIONS[lang][key] || TRANSLATIONS.en[key],
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return React.useContext(LanguageContext);
}
