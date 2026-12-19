/* eslint-disable no-dupe-keys */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useUser } from '@clerk/clerk-react'
import { useLocation } from 'react-router-dom'

const LocaleContext = createContext(null)
export const locales = [
  { code: 'en', label: 'English', native: 'English', direction: 'ltr' },
  { code: 'fr', label: 'French', native: 'Français', direction: 'ltr' },
  { code: 'ar', label: 'Arabic', native: 'العربية', direction: 'rtl' },
]

const translations = {
  fr: {
    Home: 'Accueil', Services: 'Services', 'About Us': 'À propos', 'Contact Us': 'Nous contacter',
    Inquiries: 'Demandes', Doctors: 'Médecins', 'Admin Dashboard': 'Tableau de bord',
    Appointments: 'Rendez-vous', Patients: 'Patients', 'My Profile': 'Mon profil',
    'User Records': 'Dossiers utilisateurs', DB: 'Base de données', 'Dark mode': 'Mode sombre',
    'Light mode': 'Mode clair', 'Switch to dark mode': 'Activer le mode sombre',
    'Switch to light mode': 'Activer le mode clair', 'Sign In': 'Connexion', Dentist: 'Dentiste',
    'Made with': 'Fait avec', by: 'par',
    'Trusted care for your smile': 'Des soins de confiance pour votre sourire', 'Every smile': 'Chaque sourire',
    'deserves': 'mérite des', 'expert care': 'soins experts', 'Gentle dental visits, clear treatment plans, and a calmer way to care for your oral health. Modern techniques. A warmer experience.': 'Des visites dentaires douces, des plans de traitement clairs et une approche plus sereine de votre santé bucco-dentaire. Des techniques modernes, une expérience plus humaine.',
    'Book your': 'Prenez votre', 'appointment today': 'rendez-vous aujourd’hui', 'A healthier, brighter smile is just a click away.': 'Un sourire plus sain et plus lumineux est à portée de clic.', 'Book now': 'Réserver', 'Watch our video': 'Voir notre vidéo',
    'Patient satisfaction': 'Satisfaction des patients', 'Personalized care plans': 'Plans de soins personnalisés', 'Easy booking access': 'Réservation facile', 'Core dental services': 'Soins dentaires essentiels',
    'About our clinic': 'À propos de notre clinique', 'Thoughtful dentistry': 'Une dentisterie attentive', 'with a human touch.': 'à visage humain.', 'Why patients choose us': 'Pourquoi nos patients nous choisissent', 'More than a clinic': 'Bien plus qu’une clinique', 'a better dental experience.': 'une meilleure expérience dentaire.',
    'Clear communication': 'Une communication claire', 'Gentle treatment': 'Des soins en douceur', 'Easy online booking': 'Réservation en ligne facile', 'Our services': 'Nos services', 'Complete care for': 'Des soins complets pour', 'a healthier, brighter smile.': 'un sourire plus sain et lumineux.', 'View all services': 'Voir tous les services',
    'Complete care for every smile.': 'Des soins complets pour chaque sourire.', 'Care made for you': 'Des soins pensés pour vous', 'Explore your options': 'Découvrez vos options', 'Dental care that meets you where you are.': 'Des soins dentaires adaptés à vos besoins.', 'Book appointment': 'Prendre rendez-vous', 'Not sure where to start?': 'Vous ne savez pas par où commencer ?', 'Contact us': 'Contactez-nous', 'Your next visit': 'Votre prochaine visite',
    'Let’s talk about your dental care': 'Parlons de vos soins dentaires', 'Contact our team': 'Contacter notre équipe',
    'Learn more': 'En savoir plus', 'Why patients choose us': 'Pourquoi nos patients nous choisissent',
    'We combine modern techniques with genuinely compassionate care. Our experienced team takes time to listen, explain, and create a treatment plan that fits your needs — because great dental care is about people, not just procedures.': 'Nous associons des techniques modernes à des soins profondément attentionnés. Notre équipe prend le temps d’écouter, d’expliquer et de créer un plan adapté à vos besoins.',
    'Dentist providing a gentle examination to a smiling patient': 'Un dentiste examine doucement une patiente souriante', 'A more comfortable dental experience': 'Une expérience dentaire plus agréable',
    'More than a clinic — a better dental experience.': 'Bien plus qu’une clinique : une meilleure expérience dentaire.',
    'We explain every step, so you always feel informed and in control.': 'Nous expliquons chaque étape pour que vous gardiez confiance et contrôle.',
    'Modern, minimally invasive techniques for a more comfortable experience.': 'Des techniques modernes et peu invasives pour plus de confort.',
    'Schedule your visit in seconds, whenever it works for you.': 'Prenez rendez-vous en quelques secondes, au moment qui vous convient.',
    'Preventive care & cleanings': 'Soins préventifs et nettoyages', 'A brighter, more confident you': 'Un sourire plus lumineux et assuré', 'Repair, restore, renew': 'Réparer, restaurer, renouveler', 'Quality care for all ages': 'Des soins de qualité à tout âge',
    'Sign in to view appointments': 'Connectez-vous pour voir vos rendez-vous', 'Your booked appointments are connected to your account.': 'Vos rendez-vous réservés sont associés à votre compte.',
    'Sign in to view appointments': 'Connectez-vous pour voir vos rendez-vous', 'YOUR CARE': 'VOS SOINS', 'YOUR CLINIC': 'VOTRE CLINIQUE',
    'Archives': 'Archives', 'Service:': 'Service :', 'Dentist:': 'Dentiste :', 'Price:': 'Prix :', 'Patient': 'Patient', 'Cancel': 'Annuler', 'Continue': 'Continuer', 'Back': 'Retour', 'Save': 'Enregistrer', 'Submit': 'Envoyer', 'Search': 'Rechercher', 'Loading…': 'Chargement…', 'Loading...': 'Chargement…', 'Retry': 'Réessayer', 'Refresh': 'Actualiser', 'Edit': 'Modifier', 'Delete': 'Supprimer', 'Close': 'Fermer', 'Add': 'Ajouter', 'Update': 'Mettre à jour', 'Save changes': 'Enregistrer les modifications', 'No results found': 'Aucun résultat trouvé', 'No services found': 'Aucun service trouvé', 'Select': 'Sélectionner', 'Choose a service': 'Choisissez un service', 'Choose a dentist': 'Choisissez un dentiste', 'Date': 'Date', 'Time': 'Heure', 'Name': 'Nom', 'Email': 'E-mail', 'Phone': 'Téléphone', 'Address': 'Adresse', 'Status': 'Statut', 'Pending': 'En attente', 'Approved': 'Approuvé', 'Declined': 'Refusé', 'Archived': 'Archivé', 'Overview': 'Vue d’ensemble', 'All': 'Tout', 'All statuses': 'Tous les statuts', 'Newest first': 'Plus récent', 'Oldest first': 'Plus ancien', 'Reset filters': 'Réinitialiser les filtres', 'From date': 'À partir du', 'To date': 'Jusqu’au', 'Sort by date': 'Trier par date', 'Payment status': 'Statut du paiement', 'Approval status': 'Statut d’approbation', 'Paid': 'Payé', 'Unpaid': 'Non payé', 'Partially paid': 'Partiellement payé',
    'Book an appointment': 'Prendre rendez-vous', 'Confirm appointment': 'Confirmer le rendez-vous', 'Confirm booking': 'Confirmer la réservation', 'Your appointment is confirmed.': 'Votre rendez-vous est confirmé.', 'Reason for visit': 'Motif de la visite', 'Emergency level': 'Niveau d’urgence', 'Not specified': 'Non précisé', 'Date of birth': 'Date de naissance', 'Guardian': 'Tuteur', 'Time & duration': 'Heure et durée', 'Working hours': 'Horaires de travail', 'Contact information': 'Coordonnées', 'Call us': 'Appelez-nous', 'Email us': 'Écrivez-nous', 'Visit our clinic': 'Visitez notre clinique', 'We’re here to help': 'Nous sommes là pour vous aider', 'Let’s talk about': 'Parlons de', 'your': 'vos', 'dental care': 'soins dentaires', 'Book your appointment': 'Prenez rendez-vous', 'Contact our team': 'Contacter notre équipe', 'Send an enquiry': 'Envoyer une demande', 'Call the clinic': 'Appeler la clinique', 'Use our contact form': 'Utiliser le formulaire de contact',
    'Contact the clinic | Dentist': 'Contacter la clinique | Dentist', 'View contact enquiries': 'Voir les demandes de contact', 'Friendly people.': 'Une équipe chaleureuse.', 'Real support.': 'Un vrai soutien.', 'Brighter smiles.': 'Des sourires plus éclatants.', 'Replies during clinic hours': 'Réponse pendant les heures d’ouverture', 'Confirm your visit before travelling': 'Confirmez votre visite avant de vous déplacer', 'Clinic hours': 'Horaires de la clinique', 'Local clinic time': 'Heure locale de la clinique', 'Every day': 'Tous les jours', 'Mon – Fri': 'Lun – Ven',
    'Staff access only': 'Réservé au personnel', 'Appointment approvals are available to secretary and administrator accounts.': 'Les approbations de rendez-vous sont réservées aux secrétaires et aux administrateurs.', 'No charge confirmed': 'Aucun paiement confirmé', 'remaining': 'restant', 'charged': 'payé',
    'User Records': 'Dossiers utilisateurs', 'View and manage the live user records without opening the database directly.': 'Consultez et gérez les dossiers utilisateurs sans ouvrir directement la base de données.', 'Back to home': 'Retour à l’accueil', 'Try again': 'Réessayer', 'Username': 'Nom d’utilisateur', 'Created': 'Créé le', 'Actions': 'Actions', 'Edit user': 'Modifier l’utilisateur', 'Delete': 'Supprimer', 'Deleting...': 'Suppression…',
    'Thoughtful dentistry with a human touch.': 'Une dentisterie attentive à visage humain.', 'We make room for questions, calm conversations, and treatment plans that fit real lives. Every visit is designed to feel personal from the first hello to the final follow-up.': 'Nous prenons le temps de répondre aux questions et de créer des plans de soins adaptés à votre quotidien. Chaque visite est personnelle, du premier bonjour au suivi.', 'Book your appointment': 'Prenez rendez-vous', 'Watch our story': 'Découvrez notre histoire', 'Care that starts with listening': 'Des soins qui commencent par l’écoute', 'Demo clinic information for this preview': 'Informations de démonstration de la clinique', 'More comfort.': 'Plus de confort.', 'More confidence.': 'Plus de confiance.', 'Our story': 'Notre histoire', 'A clinic built around the people who walk through our doors.': 'Une clinique pensée pour les personnes qui franchissent ses portes.', 'Our journey': 'Notre parcours', 'Care that feels clear, calm, and personal.': 'Des soins clairs, sereins et personnalisés.', 'Our mission & values': 'Notre mission et nos valeurs', 'Guided by a higher standard of care.': 'Guidés par des soins d’excellence.', 'We aim to make exceptional dental care feel accessible, comfortable, and personal at every stage.': 'Nous rendons les soins dentaires d’excellence accessibles, confortables et personnalisés à chaque étape.', 'Compassionate care': 'Des soins bienveillants', 'We listen first, answer plainly, and adapt each visit to your comfort.': 'Nous écoutons, répondons clairement et adaptons chaque visite à votre confort.', 'Modern treatment': 'Des soins modernes', 'Thoughtful technology and current methods help make care more precise.': 'Des technologies et méthodes actuelles pour des soins plus précis.', 'Transparency': 'La transparence', 'You receive clear options, practical next steps, and no rushed decisions.': 'Vous recevez des options claires, des étapes concrètes et le temps de décider.', 'Comfortable experience': 'Une expérience confortable', 'A calm setting and friendly guidance help visits feel easier from arrival onward.': 'Un cadre apaisant et un accompagnement chaleureux rendent votre visite plus agréable.', 'Meet our team': 'Rencontrez notre équipe', 'Expert care from people who care.': 'Des soins experts prodigués avec attention.', 'Meet the dentists providing our services and find the care that fits your needs.': 'Rencontrez nos dentistes et trouvez les soins qui répondent à vos besoins.', 'Explore our services': 'Découvrir nos services', 'Finding your care team…': 'Recherche de votre équipe soignante…', 'No dentists are available for booking right now.': 'Aucun dentiste n’est disponible pour le moment.', 'Why choose us': 'Pourquoi nous choisir', 'More than a clinic — a better experience.': 'Bien plus qu’une clinique : une meilleure expérience.', 'From the first booking to continued care, our focus stays on making oral health feel more manageable.': 'De la première réservation au suivi, nous rendons votre santé bucco-dentaire plus facile à gérer.', 'Personalized care for children, adults, and families': 'Des soins personnalisés pour les enfants, les adultes et les familles', 'Online appointment requests that fit your schedule': 'Des demandes de rendez-vous adaptées à votre emploi du temps', 'A calm, modern setting built around comfort': 'Un cadre moderne et apaisant pensé pour votre confort', 'Support and guidance before, during, and after your visit': 'Un accompagnement avant, pendant et après votre visite', 'Start with an appointment': 'Commencez par un rendez-vous', 'What patients say': 'Ce que disent nos patients', 'Real stories. Brighter smiles.': 'De vraies histoires, des sourires éclatants.', 'Ready for a healthier smile?': 'Prêt pour un sourire plus sain ?', 'Choose a time that works for you. We’ll take care of the next steps with warmth and clarity.': 'Choisissez l’heure qui vous convient. Nous vous accompagnerons avec attention pour la suite.',
    'Complete care for every smile.': 'Des soins complets pour chaque sourire.', 'From routine prevention to thoughtful restorative care, our team makes every visit feel clear, comfortable, and personal.': 'Des soins préventifs aux traitements restaurateurs, notre équipe rend chaque visite claire, confortable et personnalisée.', 'Not sure where to start?': 'Vous ne savez pas par où commencer ?', 'Tell us what you need and we’ll help you choose the right kind of care.': 'Dites-nous ce dont vous avez besoin et nous vous aiderons à choisir les soins adaptés.', 'Explore your options': 'Découvrez vos options', 'Dental care that meets you where you are.': 'Des soins dentaires adaptés à vos besoins.', 'Simple, transparent service information to help you plan your visit with confidence.': 'Des informations claires et transparentes pour préparer votre visite en toute confiance.', 'Showing': 'Affichage de', 'services': 'services', 'Loading services': 'Chargement des services', 'Getting the clinic’s current service catalogue.': 'Chargement du catalogue actuel de la clinique.', 'Services are unavailable': 'Les services sont indisponibles', 'Try another category to explore our complete range of care.': 'Essayez une autre catégorie pour découvrir tous nos soins.', 'A healthier smile starts with one easy appointment.': 'Un sourire plus sain commence par un rendez-vous simple.', 'Choose a time that works for you. We’ll take care of the rest.': 'Choisissez l’heure qui vous convient. Nous nous occupons du reste.', 'Safe & hygienic': 'Sûr et hygiénique', 'Your comfort and safety guide every visit.': 'Votre confort et votre sécurité guident chaque visite.', 'Warm professionals': 'Une équipe chaleureuse', 'A friendly team that takes time to listen.': 'Une équipe accueillante qui prend le temps d’écouter.', 'Comfort-forward care': 'Des soins tout en confort', 'Modern, welcoming spaces designed for ease.': 'Des espaces modernes et accueillants conçus pour votre confort.', 'Starting from': 'À partir de', 'Book this service': 'Réserver ce service', 'View profile': 'Voir le profil', 'Previous doctors': 'Dentistes précédents', 'Next doctors': 'Dentistes suivants', 'Swipe or use the arrows to explore our services': 'Balayez ou utilisez les flèches pour découvrir nos services', 'Learn more about': 'En savoir plus sur', 'Close service details': 'Fermer les détails du service',
  },
  ar: {
    Home: 'الرئيسية', Services: 'الخدمات', 'About Us': 'من نحن', 'Contact Us': 'اتصل بنا',
    Inquiries: 'الاستفسارات', Doctors: 'الأطباء', 'Admin Dashboard': 'لوحة الإدارة',
    Appointments: 'المواعيد', Patients: 'المرضى', 'My Profile': 'ملفي الشخصي',
    'User Records': 'سجلات المستخدمين', DB: 'قاعدة البيانات', 'Dark mode': 'الوضع الداكن',
    'Light mode': 'الوضع الفاتح', 'Switch to dark mode': 'التبديل إلى الوضع الداكن',
    'Switch to light mode': 'التبديل إلى الوضع الفاتح', 'Sign In': 'تسجيل الدخول', Dentist: 'طبيب الأسنان',
    'Made with': 'صُنع بـ', by: 'بواسطة',
    'Trusted care for your smile': 'رعاية موثوقة لابتسامتك', 'Every smile': 'كل ابتسامة', 'deserves': 'تستحق', 'expert care': 'رعاية متخصصة',
    'Gentle dental visits, clear treatment plans, and a calmer way to care for your oral health. Modern techniques. A warmer experience.': 'زيارات أسنان لطيفة وخطط علاج واضحة وعناية أكثر راحة بصحة الفم. تقنيات حديثة وتجربة أكثر ودًا.',
    'Book your': 'احجز', 'appointment today': 'موعدك اليوم', 'A healthier, brighter smile is just a click away.': 'ابتسامة أكثر صحة وإشراقًا على بُعد نقرة واحدة.', 'Book now': 'احجز الآن', 'Watch our video': 'شاهد الفيديو',
    'Patient satisfaction': 'رضا المرضى', 'Personalized care plans': 'خطط رعاية مخصصة', 'Easy booking access': 'حجز سهل', 'Core dental services': 'خدمات أسنان أساسية',
    'About our clinic': 'عن عيادتنا', 'Thoughtful dentistry': 'طب أسنان باهتمام', 'with a human touch.': 'بلمسة إنسانية.', 'Why patients choose us': 'لماذا يختارنا المرضى', 'More than a clinic': 'أكثر من عيادة', 'a better dental experience.': 'تجربة أسنان أفضل.',
    'Clear communication': 'تواصل واضح', 'Gentle treatment': 'علاج لطيف', 'Easy online booking': 'حجز إلكتروني سهل', 'Our services': 'خدماتنا', 'Complete care for': 'رعاية متكاملة من أجل', 'a healthier, brighter smile.': 'ابتسامة أكثر صحة وإشراقًا.', 'View all services': 'عرض جميع الخدمات',
    'Complete care for every smile.': 'رعاية متكاملة لكل ابتسامة', 'Care made for you': 'رعاية تناسبك', 'Explore your options': 'اكتشف خياراتك', 'Dental care that meets you where you are.': 'رعاية أسنان تناسب احتياجاتك.', 'Book appointment': 'احجز موعدًا', 'Not sure where to start?': 'لست متأكدًا من أين تبدأ؟', 'Contact us': 'اتصل بنا', 'Your next visit': 'زيارتك القادمة',
    'Let’s talk about your dental care': 'لنتحدث عن رعاية أسنانك', 'Contact our team': 'تواصل مع فريقنا',
    'Learn more': 'اعرف المزيد', 'Why patients choose us': 'لماذا يختارنا المرضى',
    'We combine modern techniques with genuinely compassionate care. Our experienced team takes time to listen, explain, and create a treatment plan that fits your needs — because great dental care is about people, not just procedures.': 'نجمع بين التقنيات الحديثة والرعاية الرحيمة. يخصص فريقنا الوقت للاستماع والشرح ووضع خطة علاج تناسب احتياجاتك، لأن رعاية الأسنان الجيدة تبدأ بالاهتمام بالناس.',
    'Dentist providing a gentle examination to a smiling patient': 'طبيب أسنان يجري فحصًا لطيفًا لمريضة مبتسمة', 'A more comfortable dental experience': 'تجربة أسنان أكثر راحة',
    'More than a clinic — a better dental experience.': 'أكثر من عيادة؛ تجربة أسنان أفضل.',
    'We explain every step, so you always feel informed and in control.': 'نشرح كل خطوة لتبقى على اطلاع وتشعر بالاطمئنان.',
    'Modern, minimally invasive techniques for a more comfortable experience.': 'تقنيات حديثة قليلة التدخل لتجربة أكثر راحة.',
    'Schedule your visit in seconds, whenever it works for you.': 'احجز زيارتك خلال ثوانٍ في الوقت المناسب لك.',
    'Preventive care & cleanings': 'الرعاية الوقائية والتنظيف', 'A brighter, more confident you': 'ابتسامة أكثر إشراقًا وثقة', 'Repair, restore, renew': 'إصلاح وترميم وتجديد', 'Quality care for all ages': 'رعاية مميزة لجميع الأعمار',
    'Sign in to view appointments': 'سجّل الدخول لعرض المواعيد', 'Your booked appointments are connected to your account.': 'مواعيدك المحجوزة مرتبطة بحسابك.', 'YOUR CARE': 'رعايتك', 'YOUR CLINIC': 'عيادتك',
    'Archives': 'الأرشيف', 'Service:': 'الخدمة:', 'Dentist:': 'طبيب الأسنان:', 'Price:': 'السعر:', 'Patient': 'المريض', 'Cancel': 'إلغاء', 'Continue': 'متابعة', 'Back': 'رجوع', 'Save': 'حفظ', 'Submit': 'إرسال', 'Search': 'بحث', 'Loading…': 'جارٍ التحميل…', 'Loading...': 'جارٍ التحميل…', 'Retry': 'إعادة المحاولة', 'Refresh': 'تحديث', 'Edit': 'تعديل', 'Delete': 'حذف', 'Close': 'إغلاق', 'Add': 'إضافة', 'Update': 'تحديث', 'Save changes': 'حفظ التغييرات', 'No results found': 'لم يتم العثور على نتائج', 'No services found': 'لم يتم العثور على خدمات', 'Select': 'اختيار', 'Choose a service': 'اختر خدمة', 'Choose a dentist': 'اختر طبيب أسنان', 'Date': 'التاريخ', 'Time': 'الوقت', 'Name': 'الاسم', 'Email': 'البريد الإلكتروني', 'Phone': 'الهاتف', 'Address': 'العنوان', 'Status': 'الحالة', 'Pending': 'قيد الانتظار', 'Approved': 'موافق عليه', 'Declined': 'مرفوض', 'Archived': 'مؤرشف', 'Overview': 'نظرة عامة', 'All': 'الكل', 'All statuses': 'جميع الحالات', 'Newest first': 'الأحدث أولاً', 'Oldest first': 'الأقدم أولاً', 'Reset filters': 'إعادة ضبط عوامل التصفية', 'From date': 'من تاريخ', 'To date': 'إلى تاريخ', 'Sort by date': 'الترتيب حسب التاريخ', 'Payment status': 'حالة الدفع', 'Approval status': 'حالة الموافقة', 'Paid': 'مدفوع', 'Unpaid': 'غير مدفوع', 'Partially paid': 'مدفوع جزئيًا',
    'Book an appointment': 'احجز موعدًا', 'Confirm appointment': 'تأكيد الموعد', 'Confirm booking': 'تأكيد الحجز', 'Reason for visit': 'سبب الزيارة', 'Emergency level': 'مستوى الطوارئ', 'Not specified': 'غير محدد', 'Date of birth': 'تاريخ الميلاد', 'Guardian': 'ولي الأمر', 'Time & duration': 'الوقت والمدة', 'Working hours': 'ساعات العمل', 'Contact information': 'معلومات الاتصال', 'Call us': 'اتصل بنا', 'Email us': 'راسلنا', 'Visit our clinic': 'زر عيادتنا', 'We’re here to help': 'نحن هنا لمساعدتك', 'Let’s talk about': 'لنتحدث عن', 'dental care': 'رعاية الأسنان', 'Book your appointment': 'احجز موعدك', 'Send an enquiry': 'أرسل استفسارًا', 'Call the clinic': 'اتصل بالعيادة', 'Use our contact form': 'استخدم نموذج التواصل',
    'View contact enquiries': 'عرض استفسارات التواصل', 'Friendly people.': 'فريق ودود.', 'Real support.': 'دعم حقيقي.', 'Brighter smiles.': 'ابتسامات أكثر إشراقًا.', 'Replies during clinic hours': 'الرد خلال ساعات العمل', 'Confirm your visit before travelling': 'أكد زيارتك قبل التوجه', 'Clinic hours': 'ساعات العيادة', 'Local clinic time': 'التوقيت المحلي للعيادة', 'Every day': 'يوميًا', 'Mon – Fri': 'الاثنين – الجمعة',
    'Staff access only': 'للموظفين فقط', 'Appointment approvals are available to secretary and administrator accounts.': 'اعتماد المواعيد متاح لحسابات السكرتارية والإدارة.', 'No charge confirmed': 'لم يتم تأكيد الدفع', 'remaining': 'متبقٍ', 'charged': 'مدفوع',
    'View and manage the live user records without opening the database directly.': 'اعرض سجلات المستخدمين وأدرها مباشرة دون فتح قاعدة البيانات.', 'Back to home': 'العودة للرئيسية', 'Try again': 'حاول مجددًا', 'Username': 'اسم المستخدم', 'Created': 'تاريخ الإنشاء', 'Actions': 'الإجراءات', 'Edit user': 'تعديل المستخدم', 'Deleting...': 'جارٍ الحذف…',
    'Thoughtful dentistry with a human touch.': 'طب أسنان باهتمام ولمسة إنسانية.', 'We make room for questions, calm conversations, and treatment plans that fit real lives. Every visit is designed to feel personal from the first hello to the final follow-up.': 'نخصص وقتًا للأسئلة والحديث الهادئ وخطط العلاج المناسبة لحياتك. نهتم بأن تكون كل زيارة شخصية من الترحيب الأول حتى المتابعة.', 'Watch our story': 'شاهد قصتنا', 'Care that starts with listening': 'رعاية تبدأ بالاستماع', 'Demo clinic information for this preview': 'معلومات تجريبية للعيادة', 'More comfort.': 'راحة أكبر.', 'More confidence.': 'ثقة أكبر.', 'Our story': 'قصتنا', 'A clinic built around the people who walk through our doors.': 'عيادة تهتم بكل من يدخل أبوابها.', 'Our journey': 'مسيرتنا', 'Care that feels clear, calm, and personal.': 'رعاية واضحة ومريحة وشخصية.', 'Our mission & values': 'رسالتنا وقيمنا', 'Guided by a higher standard of care.': 'نلتزم بمعايير رعاية أعلى.', 'We aim to make exceptional dental care feel accessible, comfortable, and personal at every stage.': 'نسعى إلى جعل رعاية الأسنان المميزة متاحة ومريحة وشخصية في كل مرحلة.', 'Compassionate care': 'رعاية رحيمة', 'We listen first, answer plainly, and adapt each visit to your comfort.': 'نستمع أولًا ونجيب بوضوح ونكيف الزيارة لراحتك.', 'Modern treatment': 'علاج حديث', 'Thoughtful technology and current methods help make care more precise.': 'تساعد التقنيات والأساليب الحديثة على تقديم رعاية أدق.', 'Transparency': 'الشفافية', 'You receive clear options, practical next steps, and no rushed decisions.': 'نقدم خيارات واضحة وخطوات عملية ووقتًا كافيًا لاتخاذ القرار.', 'Comfortable experience': 'تجربة مريحة', 'A calm setting and friendly guidance help visits feel easier from arrival onward.': 'توفر الأجواء الهادئة والإرشادات الودية زيارة أسهل منذ وصولك.', 'Meet our team': 'تعرف على فريقنا', 'Expert care from people who care.': 'رعاية متخصصة من أشخاص يهتمون بك.', 'Meet the dentists providing our services and find the care that fits your needs.': 'تعرف على أطباء الأسنان واختر الرعاية المناسبة لاحتياجاتك.', 'Explore our services': 'اكتشف خدماتنا', 'Finding your care team…': 'جارٍ البحث عن فريق الرعاية…', 'No dentists are available for booking right now.': 'لا يتوفر أطباء للحجز حاليًا.', 'Why choose us': 'لماذا تختارنا', 'More than a clinic — a better experience.': 'أكثر من عيادة؛ تجربة أفضل.', 'From the first booking to continued care, our focus stays on making oral health feel more manageable.': 'من الحجز الأول إلى الرعاية المستمرة، نجعل العناية بصحة الفم أسهل.', 'Personalized care for children, adults, and families': 'رعاية مخصصة للأطفال والبالغين والعائلات', 'Online appointment requests that fit your schedule': 'طلبات مواعيد إلكترونية تناسب جدولك', 'A calm, modern setting built around comfort': 'أجواء حديثة وهادئة مصممة لراحتك', 'Support and guidance before, during, and after your visit': 'دعم وإرشاد قبل زيارتك وأثناءها وبعدها', 'Start with an appointment': 'ابدأ بحجز موعد', 'What patients say': 'آراء المرضى', 'Real stories. Brighter smiles.': 'قصص حقيقية وابتسامات أكثر إشراقًا.', 'Ready for a healthier smile?': 'هل أنت مستعد لابتسامة أكثر صحة؟', 'Choose a time that works for you. We’ll take care of the next steps with warmth and clarity.': 'اختر الوقت المناسب لك وسنرشدك إلى الخطوات التالية بكل اهتمام ووضوح.',
    'Complete care for every smile.': 'رعاية متكاملة لكل ابتسامة.', 'From routine prevention to thoughtful restorative care, our team makes every visit feel clear, comfortable, and personal.': 'من الوقاية الدورية إلى العلاجات الترميمية، نجعل كل زيارة واضحة ومريحة وشخصية.', 'Not sure where to start?': 'لست متأكدًا من أين تبدأ؟', 'Tell us what you need and we’ll help you choose the right kind of care.': 'أخبرنا بما تحتاج وسنساعدك في اختيار الرعاية المناسبة.', 'Explore your options': 'اكتشف خياراتك', 'Dental care that meets you where you are.': 'رعاية أسنان تناسب احتياجاتك.', 'Simple, transparent service information to help you plan your visit with confidence.': 'معلومات واضحة وشفافة تساعدك على التخطيط لزيارتك بثقة.', 'Showing': 'عرض', 'services': 'خدمات', 'Loading services': 'جارٍ تحميل الخدمات', 'Getting the clinic’s current service catalogue.': 'جارٍ تحميل قائمة خدمات العيادة الحالية.', 'Services are unavailable': 'الخدمات غير متاحة', 'Try another category to explore our complete range of care.': 'جرّب فئة أخرى لاستكشاف جميع خدماتنا.', 'A healthier smile starts with one easy appointment.': 'ابتسامة أكثر صحة تبدأ بموعد سهل.', 'Choose a time that works for you. We’ll take care of the rest.': 'اختر الوقت المناسب لك وسنتولى الباقي.', 'Safe & hygienic': 'آمن وصحي', 'Your comfort and safety guide every visit.': 'راحتك وسلامتك أساس كل زيارة.', 'Warm professionals': 'فريق ودود ومحترف', 'A friendly team that takes time to listen.': 'فريق ودود يخصص وقتًا للاستماع.', 'Comfort-forward care': 'رعاية تضع راحتك أولًا', 'Modern, welcoming spaces designed for ease.': 'أماكن حديثة ومرحبة مصممة لراحتك.', 'Starting from': 'ابتداءً من', 'Book this service': 'احجز هذه الخدمة', 'View profile': 'عرض الملف الشخصي', 'Previous doctors': 'الأطباء السابقون', 'Next doctors': 'الأطباء التاليون', 'Swipe or use the arrows to explore our services': 'اسحب أو استخدم الأسهم لاستكشاف خدماتنا', 'Learn more about': 'اعرف المزيد عن', 'Close service details': 'إغلاق تفاصيل الخدمة',
  },
}

Object.assign(translations.fr, {
  'Select a service': 'Choisir un service', 'Select a dentist': 'Choisir un dentiste', 'Choose date and time': 'Choisir la date et l’heure',
  'Tell us about yourself': 'Parlez-nous de vous', 'Tell us about your visit': 'Parlez-nous de votre visite', 'Patient details': 'Informations du patient',
  'First name': 'Prénom', 'Last name': 'Nom', Gender: 'Genre', Male: 'Homme', Female: 'Femme', Allergies: 'Allergies',
  'Save profile': 'Enregistrer le profil', 'Create profile': 'Créer un profil', 'Update profile': 'Mettre à jour le profil',
  'My appointments': 'Mes rendez-vous', 'Upcoming appointments': 'Rendez-vous à venir', 'Past appointments': 'Rendez-vous passés',
  'Manage appointments': 'Gérer les rendez-vous', 'Book another appointment': 'Réserver un autre rendez-vous',
  'Revenue analytics': 'Analyse des revenus', 'Booking configuration': 'Configuration des réservations',
  'Working hours & days off': 'Horaires et jours de fermeture', 'Working days': 'Jours ouvrés', 'Opening time': 'Heure d’ouverture',
  'Closing time': 'Heure de fermeture', 'Days off': 'Jours de fermeture', 'Save availability rules': 'Enregistrer les disponibilités',
  'Admin management': 'Gestion administrateur', 'Create services and assign the dentists who can provide them.': 'Créez des services et affectez les dentistes qui les proposent.',
  'Add Service': 'Ajouter un service', 'Service name': 'Nom du service', Category: 'Catégorie', 'Duration (minutes)': 'Durée (minutes)',
  'Price (USD)': 'Prix (USD)', 'Assigned dentists': 'Dentistes affectés', Description: 'Description', 'Save service': 'Enregistrer le service',
  'Edit Service': 'Modifier le service', 'View profile': 'Voir le profil', 'Previous doctors': 'Dentistes précédents', 'Next doctors': 'Dentistes suivants',
  'Database': 'Base de données', 'Admin Dashboard': 'Tableau de bord administrateur', 'Patients': 'Patients', 'Doctors': 'Dentistes',
  'Staff access only': 'Réservé au personnel', 'Reset filters': 'Réinitialiser les filtres', 'Try again': 'Réessayer',
})
Object.assign(translations.ar, {
  'Select a service': 'اختر خدمة', 'Select a dentist': 'اختر طبيبًا', 'Choose date and time': 'اختر التاريخ والوقت',
  'Tell us about yourself': 'أخبرنا عنك', 'Tell us about your visit': 'أخبرنا عن زيارتك', 'Patient details': 'بيانات المريض',
  'First name': 'الاسم الأول', 'Last name': 'اسم العائلة', Gender: 'الجنس', Male: 'ذكر', Female: 'أنثى', Allergies: 'الحساسية',
  'Save profile': 'حفظ الملف الشخصي', 'Create profile': 'إنشاء ملف شخصي', 'Update profile': 'تحديث الملف الشخصي',
  'My appointments': 'مواعيدي', 'Upcoming appointments': 'المواعيد القادمة', 'Past appointments': 'المواعيد السابقة',
  'Manage appointments': 'إدارة المواعيد', 'Book another appointment': 'احجز موعدًا آخر',
  'Revenue analytics': 'تحليلات الإيرادات', 'Booking configuration': 'إعدادات الحجز',
  'Working hours & days off': 'ساعات العمل وأيام العطلة', 'Working days': 'أيام العمل', 'Opening time': 'وقت الافتتاح',
  'Closing time': 'وقت الإغلاق', 'Days off': 'أيام العطلة', 'Save availability rules': 'حفظ قواعد التوفر',
  'Admin management': 'إدارة المسؤول', 'Create services and assign the dentists who can provide them.': 'أنشئ الخدمات وحدد أطباء الأسنان الذين يقدمونها.',
  'Add Service': 'إضافة خدمة', 'Service name': 'اسم الخدمة', Category: 'الفئة', 'Duration (minutes)': 'المدة (بالدقائق)',
  'Price (USD)': 'السعر (دولار)', 'Assigned dentists': 'أطباء الأسنان المعينون', Description: 'الوصف', 'Save service': 'حفظ الخدمة',
  'Edit Service': 'تعديل الخدمة', 'View profile': 'عرض الملف الشخصي', 'Previous doctors': 'الأطباء السابقون', 'Next doctors': 'الأطباء التاليون',
  Database: 'قاعدة البيانات', 'Admin Dashboard': 'لوحة الإدارة', Patients: 'المرضى', Doctors: 'الأطباء',
  'Staff access only': 'للموظفين فقط', 'Reset filters': 'إعادة ضبط عوامل التصفية', 'Try again': 'حاول مجددًا',
})

Object.assign(translations.fr, {
  'Loading appointments…': 'Chargement des rendez-vous…', 'Loading appointments from the database…': 'Chargement des rendez-vous…',
  'Loading dashboard…': 'Chargement du tableau de bord…', 'Loading database data…': 'Chargement des données…',
  'Loading patients from the database…': 'Chargement des patients…', 'Loading doctors…': 'Chargement des dentistes…',
  'Loading doctor profile…': 'Chargement du profil du dentiste…', 'Loading booking options...': 'Chargement des options de réservation…',
  'Loading inquiries…': 'Chargement des demandes…', 'Loading billing…': 'Chargement de la facturation…',
  'Loading revenue…': 'Chargement des revenus…', 'Loading services…': 'Chargement des services…',
  'Loading our team': 'Chargement de notre équipe', 'Finding your care team…': 'Recherche de votre équipe soignante…',
  'Counting patient profiles...': 'Comptage des profils patients…', 'Checking availability...': 'Vérification des disponibilités…',
  'Checking attached appointments…': 'Vérification des rendez-vous associés…', 'Saving…': 'Enregistrement…',
  'Saving...': 'Enregistrement…', 'Transferring…': 'Transfert…', 'Deleting...': 'Suppression…',
  'Sending…': 'Envoi…', 'Processing…': 'Traitement…', 'Loading appointments…': 'Chargement des rendez-vous…',
  'Could not load services.': 'Impossible de charger les services.', 'Unable to load booking options.': 'Impossible de charger les options de réservation.',
  Loading: 'Chargement', 'Loading our team': 'Chargement de notre équipe', 'Loading hours...': 'Chargement des horaires…',
  'Loading clinic settings…': 'Chargement des paramètres de la clinique…', 'Loading patient details from the database…': 'Chargement des informations du patient…',
  'Loading patients from the database…': 'Chargement des patients…', 'Loading doctor profile…': 'Chargement du profil du dentiste…',
  'Loading booking options...': 'Chargement des options de réservation…', 'Loading inquiries': 'Chargement des demandes',
  'Loading services': 'Chargement des services', 'Loading dashboard…': 'Chargement du tableau de bord…',
  'Checking availability...': 'Vérification des disponibilités…', 'Unable to check availability.': 'Impossible de vérifier les disponibilités.',
  'Saving details': 'Enregistrement des informations', 'Saving schedule': 'Enregistrement du planning',
  'Uploading image…': 'Téléversement de l’image…', 'Reading image…': 'Lecture de l’image…',
  'Message Inquiries': 'Messages reçus', 'Contact inquiries from your website, including contact form submissions and direct emails.': 'Messages reçus depuis votre site, notamment les formulaires de contact et les e-mails directs.',
  'Search inquiries': 'Rechercher des messages', 'Search inquiries...': 'Rechercher des messages…', 'Filter inquiries': 'Filtrer les messages', 'Add Inquiry': 'Ajouter un message',
  'All Inquiries': 'Tous les messages', Unread: 'Non lus', Read: 'Lus', 'Total Inquiries': 'Total des messages',
  'Favorites only': 'Favoris uniquement', Source: 'Source', 'All sources': 'Toutes les sources', 'Clear filters': 'Effacer les filtres',
  'Inquiry status filters': 'Filtres de statut des messages', 'Sort by:': 'Trier par :', 'Unread first': 'Non lus en premier',
  'No inquiries found': 'Aucun message trouvé', 'Try a different search or clear your filters.': 'Modifiez votre recherche ou effacez les filtres.',
  'Inquiries will appear here when they arrive.': 'Les messages apparaîtront ici lorsqu’ils seront reçus.',
  Archived: 'Archivés', New: 'Nouveau', 'Contact Form': 'Formulaire de contact', 'Mark as': 'Marquer comme',
  'Mark as Read': 'Marquer comme lu', 'Mark as Unread': 'Marquer comme non lu', Reply: 'Répondre', Restore: 'Restaurer',
  Archive: 'Archiver', 'More options': 'Plus d’options', 'Show preview': 'Afficher l’aperçu', 'View full message': 'Voir le message complet',
  'Copy email address': 'Copier l’adresse e-mail', 'Reply in clinic Gmail': 'Répondre dans Gmail de la clinique',
  No: 'Aucun', inquiries: 'messages', 'inquiries found': 'messages trouvés', unread: 'non lus', read: 'lus', archived: 'archivés', Page: 'Page', 'All Inquiries (': 'Tous les messages (',
  'Add Inquiry': 'Ajouter un message', 'Record a message received by your clinic.': 'Enregistrer un message reçu par la clinique.',
  'Full name': 'Nom complet', 'Email address': 'Adresse e-mail', 'Phone number (optional)': 'Téléphone (facultatif)', 'Subject (optional)': 'Objet (facultatif)', Message: 'Message',
  'Doctors Directory': 'Annuaire des dentistes', 'People & care team': 'Équipe médicale', 'Manage dental professionals, schedules, and patient assignments.': 'Gérez les dentistes, leurs horaires et les patients qui leur sont attribués.',
  'View our dental professionals and their specialties.': 'Consultez nos dentistes et leurs spécialités.', 'Close form': 'Fermer le formulaire', 'Add Doctor': 'Ajouter un dentiste',
  'Total Doctors': 'Nombre de dentistes', 'Active Doctors': 'Dentistes actifs', 'On Duty Today': 'De garde aujourd’hui', 'Appointments Today': 'Rendez-vous aujourd’hui',
  'Search doctors': 'Rechercher des dentistes', 'Search by name, specialty, or license': 'Rechercher par nom, spécialité ou licence',
  'Filter by specialty': 'Filtrer par spécialité', 'All specialties': 'Toutes les spécialités', 'Filter by clinic': 'Filtrer par clinique', 'All clinics': 'Toutes les cliniques',
  'Filter by status': 'Filtrer par statut', 'All status': 'Tous les statuts', 'Doctor display mode': 'Mode d’affichage des dentistes', 'Grid view': 'Vue en grille', 'List view': 'Vue en liste',
  'No doctors match these filters': 'Aucun dentiste ne correspond à ces filtres', 'No doctors yet': 'Aucun dentiste pour le moment',
  'Try changing your search or filters.': 'Modifiez votre recherche ou vos filtres.', 'Add a doctor profile to start building your care team.': 'Ajoutez un profil de dentiste pour constituer votre équipe.', 'Doctors will appear here when available.': 'Les dentistes apparaîtront ici lorsqu’ils seront disponibles.',
  'Edit doctor': 'Modifier le dentiste', 'New doctor': 'Nouveau dentiste', 'Enter professional details and choose the clinics where they work.': 'Saisissez les informations professionnelles et choisissez les cliniques où il exerce.',
  'Select gender': 'Choisir le genre', 'General dentistry': 'Dentisterie générale', 'Assigned clinics': 'Cliniques attribuées', Biography: 'Biographie', 'Profile photo': 'Photo de profil',
  'Use Ctrl or Command to select multiple.': 'Utilisez Ctrl ou Commande pour en sélectionner plusieurs.', 'Create doctor': 'Créer le dentiste', 'Save schedule': 'Enregistrer le planning',
  'No hours today': 'Aucun horaire aujourd’hui', 'No clinic assigned': 'Aucune clinique attribuée', 'View Profile': 'Voir le profil', 'Edit details': 'Modifier les informations',
  'Deactivate doctor': 'Désactiver le dentiste', 'Activate doctor': 'Activer le dentiste', 'Doctors directory': 'Annuaire des dentistes',
  'Doctor information': 'Informations du dentiste', 'Weekly availability': 'Disponibilités hebdomadaires', 'Add intervals for an assigned clinic. Overlapping times are rejected.': 'Ajoutez des créneaux pour une clinique attribuée. Les horaires qui se chevauchent sont refusés.',
  'Add hours': 'Ajouter des horaires', 'No working hours have been entered.': 'Aucun horaire de travail n’a été renseigné.', 'Time off': 'Congés',
  'Assigned patients': 'Patients attribués', 'No appointment history is available for this doctor.': 'Aucun historique de rendez-vous disponible pour ce dentiste.', 'No appointments found.': 'Aucun rendez-vous trouvé.',
  Treatments: 'Traitements', 'No treatments are linked to this doctor.': 'Aucun traitement n’est associé à ce dentiste.', 'Profile settings': 'Paramètres du profil',
  'Manage this doctor’s profile and account status.': 'Gérez le profil et le statut du compte de ce dentiste.', 'Settings are available to administrators only.': 'Les paramètres sont réservés aux administrateurs.',
})
Object.assign(translations.ar, {
  'Loading appointments…': 'جارٍ تحميل المواعيد…', 'Loading appointments from the database…': 'جارٍ تحميل المواعيد…',
  'Loading dashboard…': 'جارٍ تحميل لوحة المعلومات…', 'Loading database data…': 'جارٍ تحميل البيانات…',
  'Loading patients from the database…': 'جارٍ تحميل المرضى…', 'Loading doctors…': 'جارٍ تحميل أطباء الأسنان…',
  'Loading doctor profile…': 'جارٍ تحميل ملف طبيب الأسنان…', 'Loading booking options...': 'جارٍ تحميل خيارات الحجز…',
  'Loading inquiries…': 'جارٍ تحميل الاستفسارات…', 'Loading billing…': 'جارٍ تحميل الفواتير…',
  'Loading revenue…': 'جارٍ تحميل الإيرادات…', 'Loading services…': 'جارٍ تحميل الخدمات…',
  'Loading our team': 'جارٍ تحميل فريقنا', 'Finding your care team…': 'جارٍ البحث عن فريق الرعاية…',
  'Counting patient profiles...': 'جارٍ إحصاء ملفات المرضى…', 'Checking availability...': 'جارٍ التحقق من التوفر…',
  'Checking attached appointments…': 'جارٍ التحقق من المواعيد المرتبطة…', 'Saving…': 'جارٍ الحفظ…',
  'Saving...': 'جارٍ الحفظ…', 'Transferring…': 'جارٍ النقل…', 'Deleting...': 'جارٍ الحذف…',
  'Sending…': 'جارٍ الإرسال…', 'Processing…': 'جارٍ المعالجة…',
  'Could not load services.': 'تعذر تحميل الخدمات.', 'Unable to load booking options.': 'تعذر تحميل خيارات الحجز.',
  Loading: 'جارٍ التحميل', 'Loading our team': 'جارٍ تحميل فريقنا', 'Loading hours...': 'جارٍ تحميل ساعات العمل…',
  'Loading clinic settings…': 'جارٍ تحميل إعدادات العيادة…', 'Loading patient details from the database…': 'جارٍ تحميل بيانات المريض…',
  'Loading patients from the database…': 'جارٍ تحميل المرضى…', 'Loading doctor profile…': 'جارٍ تحميل ملف طبيب الأسنان…',
  'Loading booking options...': 'جارٍ تحميل خيارات الحجز…', 'Loading inquiries': 'جارٍ تحميل الاستفسارات',
  'Loading services': 'جارٍ تحميل الخدمات', 'Loading dashboard…': 'جارٍ تحميل لوحة المعلومات…',
  'Checking availability...': 'جارٍ التحقق من التوفر…', 'Unable to check availability.': 'تعذر التحقق من التوفر.',
  'Saving details': 'جارٍ حفظ البيانات', 'Saving schedule': 'جارٍ حفظ الجدول',
  'Uploading image…': 'جارٍ رفع الصورة…', 'Reading image…': 'جارٍ قراءة الصورة…',
  'Message Inquiries': 'رسائل واستفسارات', 'Contact inquiries from your website, including contact form submissions and direct emails.': 'الرسائل الواردة من موقعك، بما فيها نماذج التواصل ورسائل البريد المباشرة.',
  'Search inquiries': 'ابحث في الرسائل', 'Search inquiries...': 'ابحث في الرسائل…', 'Filter inquiries': 'تصفية الرسائل', 'Add Inquiry': 'إضافة رسالة',
  'All Inquiries': 'كل الرسائل', Unread: 'غير مقروء', Read: 'مقروء', 'Total Inquiries': 'إجمالي الرسائل',
  'Favorites only': 'المفضلة فقط', Source: 'المصدر', 'All sources': 'كل المصادر', 'Clear filters': 'مسح عوامل التصفية',
  'Inquiry status filters': 'تصفية حالة الرسائل', 'Sort by:': 'ترتيب حسب:', 'Unread first': 'غير المقروء أولًا',
  'No inquiries found': 'لم يتم العثور على رسائل', 'Try a different search or clear your filters.': 'جرّب بحثًا آخر أو امسح عوامل التصفية.',
  'Inquiries will appear here when they arrive.': 'ستظهر الرسائل هنا عند ورودها.',
  Archived: 'مؤرشف', New: 'جديد', 'Contact Form': 'نموذج التواصل', 'Mark as': 'تحديد كـ',
  'Mark as Read': 'تحديد كمقروء', 'Mark as Unread': 'تحديد كغير مقروء', Reply: 'رد', Restore: 'استعادة',
  Archive: 'أرشفة', 'More options': 'خيارات إضافية', 'Show preview': 'عرض المعاينة', 'View full message': 'عرض الرسالة كاملة',
  'Copy email address': 'نسخ عنوان البريد الإلكتروني', 'Reply in clinic Gmail': 'الرد عبر بريد العيادة',
  No: 'لا توجد', inquiries: 'رسائل', 'inquiries found': 'رسائل تم العثور عليها', unread: 'غير مقروء', read: 'مقروء', archived: 'مؤرشف', Page: 'الصفحة', 'All Inquiries (': 'كل الرسائل (',
  'Record a message received by your clinic.': 'سجّل رسالة واردة إلى العيادة.',
  'Full name': 'الاسم الكامل', 'Email address': 'عنوان البريد الإلكتروني', 'Phone number (optional)': 'رقم الهاتف (اختياري)', 'Subject (optional)': 'الموضوع (اختياري)', Message: 'الرسالة',
  'Doctors Directory': 'دليل أطباء الأسنان', 'People & care team': 'الفريق الطبي', 'Manage dental professionals, schedules, and patient assignments.': 'أدر أطباء الأسنان وجداولهم والمرضى المعينين لهم.',
  'View our dental professionals and their specialties.': 'تعرّف على أطباء الأسنان وتخصصاتهم.', 'Close form': 'إغلاق النموذج', 'Add Doctor': 'إضافة طبيب أسنان',
  'Total Doctors': 'إجمالي الأطباء', 'Active Doctors': 'الأطباء النشطون', 'On Duty Today': 'المناوبون اليوم', 'Appointments Today': 'مواعيد اليوم',
  'Search doctors': 'ابحث عن طبيب', 'Search by name, specialty, or license': 'ابحث بالاسم أو التخصص أو رقم الترخيص',
  'Filter by specialty': 'تصفية حسب التخصص', 'All specialties': 'كل التخصصات', 'Filter by clinic': 'تصفية حسب العيادة', 'All clinics': 'كل العيادات',
  'Filter by status': 'تصفية حسب الحالة', 'All status': 'كل الحالات', 'Doctor display mode': 'طريقة عرض الأطباء', 'Grid view': 'عرض شبكي', 'List view': 'عرض قائمة',
  'No doctors match these filters': 'لا يوجد أطباء يطابقون عوامل التصفية', 'No doctors yet': 'لا يوجد أطباء حتى الآن',
  'Try changing your search or filters.': 'جرّب تعديل البحث أو عوامل التصفية.', 'Add a doctor profile to start building your care team.': 'أضف ملف طبيب لبدء تكوين فريق الرعاية.', 'Doctors will appear here when available.': 'سيظهر الأطباء هنا عند توفرهم.',
  'Edit doctor': 'تعديل الطبيب', 'New doctor': 'طبيب جديد', 'Enter professional details and choose the clinics where they work.': 'أدخل المعلومات المهنية واختر العيادات التي يعمل بها الطبيب.',
  'Select gender': 'اختر الجنس', 'General dentistry': 'طب الأسنان العام', 'Assigned clinics': 'العيادات المعينة', Biography: 'السيرة الذاتية', 'Profile photo': 'الصورة الشخصية',
  'Use Ctrl or Command to select multiple.': 'استخدم Ctrl أو Command لاختيار عدة عناصر.', 'Create doctor': 'إنشاء طبيب', 'Save schedule': 'حفظ الجدول',
  'No hours today': 'لا توجد ساعات عمل اليوم', 'No clinic assigned': 'لم يتم تعيين عيادة', 'View Profile': 'عرض الملف الشخصي', 'Edit details': 'تعديل التفاصيل',
  'Deactivate doctor': 'إلغاء تفعيل الطبيب', 'Activate doctor': 'تفعيل الطبيب', 'Doctors directory': 'دليل الأطباء',
  'Doctor information': 'معلومات الطبيب', 'Weekly availability': 'التوفر الأسبوعي', 'Add intervals for an assigned clinic. Overlapping times are rejected.': 'أضف فترات زمنية لعيادة معينة. سيتم رفض الأوقات المتداخلة.',
  'Add hours': 'إضافة ساعات عمل', 'No working hours have been entered.': 'لم يتم إدخال ساعات العمل.', 'Time off': 'إجازة',
  'Assigned patients': 'المرضى المعينون', 'No appointment history is available for this doctor.': 'لا يوجد سجل مواعيد لهذا الطبيب.', 'No appointments found.': 'لم يتم العثور على مواعيد.',
  Treatments: 'العلاجات', 'No treatments are linked to this doctor.': 'لا توجد علاجات مرتبطة بهذا الطبيب.', 'Profile settings': 'إعدادات الملف الشخصي',
  'Manage this doctor’s profile and account status.': 'أدر الملف الشخصي وحالة الحساب لهذا الطبيب.', 'Settings are available to administrators only.': 'الإعدادات متاحة للمسؤولين فقط.',
})

// Match complete public-page labels so short words never replace parts of names or sentences.
const arabicPageText = {
  '“A more comfortable dental experience”': '«تجربة أكثر راحة في عيادة الأسنان»',

  'We could not load our services. Please refresh the page to try again.': 'تعذّر تحميل الخدمات. يرجى تحديث الصفحة للمحاولة مجددًا.',
  'Preventive Care': 'العناية الوقائية',
  'Restorative': 'ترميم الأسنان',
  'Cosmetic': 'تجميل الأسنان',
  'Orthodontics': 'تقويم الأسنان',
  'Oral Surgery': 'جراحة الفم',
  'Dental service': 'خدمة علاج الأسنان',
  'Next service': 'الخدمة التالية',
  'Previous service': 'الخدمة السابقة',
  'Dentists for this service': 'أطباء الأسنان الذين يقدمون هذه الخدمة',

  'Read biography': 'اقرأ السيرة الذاتية',
  'Trainee': 'متدرّب',
  'Meet your care team': 'تعرّف إلى فريق الرعاية',

  'Cavity clearing': 'علاج تسوّس الأسنان',
  'Clearing cavities and refilling them with arificial paste': 'إزالة التسوّس وترميم الأسنان بالحشوات.',
  'An examination of your teeth and gums to check your oral health and discuss any concerns.': 'فحص الأسنان واللثة لتقييم صحة الفم ومناقشة أي مخاوف لديك.',
  'Discuss your dental concerns with a dentist and explore suitable treatment options.': 'ناقش ما يقلقك بشأن أسنانك مع الطبيب وتعرّف إلى خيارات العلاج المناسبة.',
  'Professional cleaning to remove plaque and tartar and help maintain healthy teeth and gums.': 'تنظيف احترافي لإزالة الترسبات والجير والحفاظ على صحة الأسنان واللثة.',
  'Professional teeth whitening to brighten your smile and reduce surface stains.': 'تبييض احترافي للأسنان لإضفاء إشراقة على ابتسامتك وتخفيف التصبغات السطحية.',
  'Ask our team about this service and the care options available to you.': 'اسأل فريقنا عن هذه الخدمة وخيارات الرعاية المتاحة لك.',
  'Dentists': 'أطباء الأسنان',
  'Free': 'مجانًا',
  'From': 'ابتداءً من',
  'min': 'دقيقة',
  '24h': '٢٤ ساعة',
  'heart': 'حب',
  'admin': 'مدير',
  'superadmin': 'مدير النظام',
  'secretary': 'سكرتير',
  'patient': 'مريض',
  'Choose language': 'اختر اللغة',
  'Toggle menu': 'تبديل القائمة',

  'Contact the clinic | Dentist': 'تواصل معنا | عيادة الأسنان',
  'your dental care': 'العناية بأسنانك',
  'Whether you’re ready to book, have a question, or just want some advice — our friendly team is here to help. We’re committed to making your dental experience simple, comfortable, and stress-free.': 'سواء أردت حجز موعد أو طرح سؤال أو طلب نصيحة، فريقنا هنا لمساعدتك. نحرص على أن تكون زيارتك لعيادة الأسنان سهلة ومريحة وخالية من التوتر.',
  'Dental professional caring for a patient': 'طبيبة أسنان تعتني بمريضة',
  'Get in touch': 'تواصل معنا',
  'Send us a message': 'أرسل لنا رسالة',
  'Send a general enquiry. To request an appointment, use Book an appointment. For urgent concerns, call the clinic.': 'أرسل استفسارًا عامًا هنا. لطلب موعد، اختر «احجز موعدًا». للحالات العاجلة، اتصل بالعيادة.',
  'Your message is ready. We’ll be in touch soon.': 'تم إرسال رسالتك. سنتواصل معك قريبًا.',
  'Phone number': 'رقم الهاتف',
  'Service interest': 'الخدمة المطلوبة',
  'Other': 'أخرى',
  'Website': 'الموقع الإلكتروني',
  'We store your enquiry so clinic staff can respond. Please avoid sending medical records.': 'نحتفظ باستفسارك ليتمكن فريق العيادة من الرد عليك. يرجى عدم إرسال سجلات طبية.',
  'Our clinic': 'عيادتنا',
  'Visit us at our clinic': 'تفضّل بزيارة عيادتنا',
  'We’d love to welcome you in person. Contact us for directions and any access requirements before your visit.': 'يسعدنا استقبالك في العيادة. تواصل معنا قبل زيارتك لمعرفة الطريق ومناقشة أي احتياجات لتسهيل الوصول.',
  'Family Clinic, Saida': 'عيادة العائلة، صيدا',
  'Saida, Lebanon. Contact our team to confirm the entrance, parking, and accessibility arrangements.': 'صيدا، لبنان. تواصل مع فريقنا للتأكد من موقع المدخل ومواقف السيارات وتجهيزات تسهيل الوصول.',
  'Find on Google Maps': 'عرض الموقع على خرائط جوجل',
  'Open Google Maps': 'فتح خرائط جوجل',
  'Find us on Google Maps': 'موقعنا على خرائط جوجل',
  'Google Maps': 'خرائط جوجل',
  'Opening hours': 'أوقات الدوام',
  'Closed': 'مغلق',
  'Clinic schedule unavailable': 'جدول الدوام غير متاح',
  'Quick answers': 'إجابات سريعة',
  'Frequently asked questions': 'الأسئلة الشائعة',
  'Find answers to common questions, or get in touch with our team for more help.': 'اطّلع على إجابات الأسئلة الشائعة أو تواصل مع فريقنا لمزيد من المساعدة.',
  'Still have questions?': 'هل لديك أسئلة أخرى؟',
  'Our friendly team is here to help you with anything you need.': 'فريقنا هنا لمساعدتك في كل ما تحتاج إليه.',
  'How do I book an appointment?': 'كيف أحجز موعدًا؟',
  'Use the Book an appointment button to choose a service and request a time. Our team will confirm the details with you.': 'اضغط على «احجز موعدًا» لاختيار الخدمة والوقت المناسب. سيتواصل معك فريقنا لتأكيد التفاصيل.',
  'Do you accept dental insurance?': 'هل تقبلون التأمين على علاج الأسنان؟',
  'We work with many dental insurance plans. Contact our team with your provider details and we’ll help you understand your coverage.': 'نتعامل مع العديد من برامج التأمين على علاج الأسنان. زوّدنا ببيانات شركة التأمين لنساعدك في معرفة ما يغطيه تأمينك.',
  'What should I bring to my first visit?': 'ماذا أحضر معي في زيارتي الأولى؟',
  'Please bring a photo ID, your insurance information (if applicable), and a list of any medications you take.': 'يرجى إحضار وثيقة هوية تحمل صورتك وبيانات التأمين إن وجدت وقائمة بالأدوية التي تتناولها.',
  'How can I reschedule my appointment?': 'كيف أغيّر موعدي؟',
  'Call us or send a message at least 24 hours before your visit, and we’ll find another time that works for you.': 'اتصل بنا أو أرسل رسالة قبل موعدك بـ٢٤ ساعة على الأقل لنحدّد وقتًا آخر يناسبك.',
  'Call to confirm hours': 'اتصل لتأكيد أوقات الدوام',
  'Contact us for hours': 'تواصل معنا لمعرفة أوقات الدوام',
  'Loading hours...': 'جارٍ تحميل أوقات الدوام…',
  'Contact us for directions': 'تواصل معنا لمعرفة الطريق',
  'Your full name': 'اسمك الكامل',
  '+961 phone number': 'رقم الهاتف مع رمز لبنان ‎+961',
  'How can we help? Please avoid sensitive medical details.': 'كيف يمكننا مساعدتك؟ يرجى تجنّب ذكر تفاصيل طبية حساسة.',
  'Sending...': 'جارٍ الإرسال…',
  'Send message': 'إرسال الرسالة',
  'Need urgent help?': 'هل تحتاج إلى مساعدة عاجلة؟',
  'Before your visit': 'قبل زيارتك',
  'For urgent dental enquiries, call during opening hours.': 'للاستفسارات العاجلة المتعلقة بالأسنان، اتصل خلال أوقات الدوام.',
  'Send a general enquiry to confirm visit details.': 'أرسل استفسارًا عامًا لتأكيد تفاصيل زيارتك.',
  'Sunday': 'الأحد',
  'Monday': 'الاثنين',
  'Tuesday': 'الثلاثاء',
  'Wednesday': 'الأربعاء',
  'Thursday': 'الخميس',
  'Friday': 'الجمعة',
  'Saturday': 'السبت',
  'Dental Checkup': 'فحص الأسنان',
  'Dental Consultation': 'استشارة طب الأسنان',
  'Teeth Cleaning': 'تنظيف الأسنان',
  'Teeth Whitening': 'تبييض الأسنان',
  'General Dentistry': 'طب الأسنان العام',
  'Cosmetic Dentistry': 'تجميل الأسنان',
  'Restorative Dentistry': 'ترميم الأسنان',
  'Family Dentistry': 'طب أسنان العائلة',
  'every smile.': 'كل ابتسامة.',
  'Modern technology': 'تقنيات حديثة',
  'Precise care with a gentler touch.': 'عناية دقيقة بلمسة لطيفة.',
  'Experienced team': 'فريق ذو خبرة',
  'Knowledgeable people who listen.': 'مختصون يصغون إليك.',
  'Personalized plans': 'خطط علاج فردية',
  'Care shaped around your priorities.': 'رعاية تراعي أولوياتك.',
  'service': 'خدمة',
  'across all categories.': 'في جميع الفئات.',
  'Our dental team': 'فريق أطباء الأسنان',
  'All doctors': 'جميع الأطباء',
  'Find your dentist': 'اختر طبيب أسنانك',
  'Get to know our team and choose the care that feels right for you.': 'تعرّف إلى فريقنا واختر الرعاية التي تناسبك.',
  'Service': 'الخدمة',
  'All services': 'جميع الخدمات',
  'Contact the clinic to discuss care with this dentist.': 'تواصل مع العيادة لمناقشة العلاج مع هذا الطبيب.',
  'dentist': 'طبيب أسنان',
  'dentists': 'أطباء أسنان',
  'Search by name, specialty, or service': 'ابحث بالاسم أو التخصص أو الخدمة',
  'matching your search': 'يطابق بحثك',
  'available to explore': 'متاح للاطلاع',
  'Profile unavailable': 'الملف غير متاح',
  'No dentists found': 'لم نعثر على أطباء أسنان',
  'Explore the directory to find another dentist.': 'تصفّح الدليل للعثور على طبيب آخر.',
  'Try another name or service.': 'جرّب اسمًا أو خدمة أخرى.',
  'What began as a small local practice is now a place for care that feels considered. We bring together a welcoming team, a modern space, and time to talk through what matters to you.': 'بدأنا بعيادة صغيرة في الحي، واليوم نقدّم لك رعاية تراعي احتياجاتك. يستقبلك فريقنا في عيادة حديثة ويخصّص وقتًا للاستماع إلى ما يهمّك.',
  'Demo feedback cards, ready to be replaced by approved reviews from your patient platform.': 'آراء تجريبية يمكن استبدالها بتقييمات معتمدة من منصة المرضى.',
  'Your healthier smile starts here': 'ابتسامتك الصحية تبدأ هنا',
  'Dentist Care & Smile Clinic': 'عيادة الأسنان',
  'Demo 1,200+': 'مثال ‎1,200+',
  'patients cared for': 'مريض تلقّى الرعاية',
  'Demo 4.9/5': 'مثال ‎4.9/5',
  'patient feedback': 'تقييم المرضى',
  'Demo 12 years': 'مثال ١٢ عامًا',
  'serving our community': 'في خدمة مجتمعنا',
  '4 care areas': '٤ مجالات للرعاية',
  'specialized services': 'خدمات متخصصة',
  'The team explained the plan in a way I could actually understand. I left feeling calm and cared for.': 'شرح لي الفريق الخطة بطريقة واضحة، وغادرت وأنا أشعر بالراحة والاهتمام.',
  'Demo patient A.': 'مريض تجريبي أ',
  'Booking was simple, and everyone made the visit feel unhurried from the moment I arrived.': 'كان الحجز سهلًا، ومنذ وصولي منحني الجميع الوقت الكافي دون استعجال.',
  'Demo patient B.': 'مريض تجريبي ب',
  'A warm space, kind people, and a thoughtful follow-up. This is the dental care I had hoped to find.': 'مكان مريح وفريق لطيف ومتابعة باهتمام. هذه هي العناية بالأسنان التي تمنيتها.',
  'Demo patient C.': 'مريض تجريبي ج',
}

function translate(language, value) {
  if (language === 'ar' && Object.hasOwn(arabicPageText, value)) return arabicPageText[value]
  return translations[language]?.[value] || value
}

// eslint-disable-next-line react/prop-types
export function LocaleProvider({ children }) {
  const { user, isLoaded } = useUser()
  const location = useLocation()
  const isEnglishOnlyRoute = ['/db', '/users'].includes(location.pathname)
  const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'en')
  const localizedTextSources = useRef(new WeakMap())
  const activeLanguage = isEnglishOnlyRoute ? 'en' : language

  useEffect(() => {
    if (!isLoaded) return
    const saved = user?.unsafeMetadata?.language
    if (locales.some(({ code }) => code === saved)) setLanguage(saved)
    else if (user && locales.some(({ code }) => code === language)) {
      user.update({ unsafeMetadata: { ...user.unsafeMetadata, language } }).catch(() => {})
    }
  // Initialize once per account; language changes are saved by setLanguagePreference.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, user?.id])

  useEffect(() => {
    const locale = locales.find(({ code }) => code === activeLanguage) || locales[0]
    document.documentElement.lang = locale.code
    document.documentElement.dir = locale.direction
    localStorage.setItem('language', locale.code)
  }, [activeLanguage])

  // Localize static UI rendered by every route, including dialogs and lists that
  // mount after navigation. The source text is retained so switching languages
  // never translates a previous translation.
  useEffect(() => {
    const dictionary = translations[activeLanguage] || {}
    const reverse = new Map(Object.entries(translations).flatMap(([locale, entries]) => locale === 'en' ? [] : Object.entries(entries).map(([source, translated]) => [translated, source])))
    for (const [source, translated] of Object.entries(arabicPageText)) {
      if (!reverse.has(translated)) reverse.set(translated, source)
    }
    const originals = localizedTextSources.current
    const translateValue = (source) => {
      if (activeLanguage === 'en') return source
      const exact = translate(activeLanguage, source)
      if (exact !== source) return exact
      if (activeLanguage === 'ar' && /^\d+ years? of experience$/.test(source)) {
        const years = parseInt(source, 10)
        if (years === 1) return 'سنة واحدة من الخبرة'
        if (years === 2) return 'سنتان من الخبرة'
        return years <= 10 ? years + ' سنوات من الخبرة' : years + ' سنة من الخبرة'
      }
      if (activeLanguage === 'ar' && ['/', '/about', '/services', '/contact'].includes(location.pathname)) return source
      return Object.entries(dictionary)
        .filter(([key]) => key.length > 3 && source.includes(key))
        .sort(([a], [b]) => b.length - a.length)
        .reduce((value, [key, translated]) => value.replaceAll(key, translated), source)
    }
    const translateText = (node) => {
      const current = node.nodeValue
      const trimmed = current.trim()
      if (!trimmed) return
      let state = originals.get(node)
      if (!state || current !== state.translated) {
        const original = reverse.get(trimmed) || trimmed
        state = { original, translated: current }
        originals.set(node, state)
      }
      const translated = translateValue(state.original)
      const leading = current.match(/^\s*/)?.[0] || ''
      const trailing = current.match(/\s*$/)?.[0] || ''
      const next = `${leading}${translated}${trailing}`
      if (node.nodeValue !== next) {
        state.translated = next
        node.nodeValue = next
      } else state.translated = current
    }
    const translateAttributes = (element) => {
      for (const attribute of ['placeholder', 'aria-label', 'title', 'alt']) {
        const value = element.getAttribute(attribute)
        if (!value) continue
        const source = reverse.get(value) || value
        const translated = translateValue(source)
        if (translated !== value) element.setAttribute(attribute, translated)
      }
    }
    const translateElement = (element) => {
      if (!(element instanceof Element)) return
      translateAttributes(element)
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
      let node
      while ((node = walker.nextNode())) {
        if (node.nodeType === Node.TEXT_NODE) translateText(node)
        else translateAttributes(node)
      }
    }
    translateElement(document.body)
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'characterData') translateText(record.target)
        else for (const node of record.addedNodes) {
          if (node.nodeType === Node.TEXT_NODE) translateText(node)
          else if (node.nodeType === Node.ELEMENT_NODE) translateElement(node)
        }
      }
    })
    observer.observe(document.body, { childList: true, characterData: true, subtree: true })
    return () => observer.disconnect()
  }, [activeLanguage, location.pathname])

  const setLanguagePreference = useCallback(async (code) => {
    if (!locales.some(({ code: item }) => item === code)) return
    setLanguage(code)
    try {
      if (user) await user.update({ unsafeMetadata: { ...user.unsafeMetadata, language: code } })
    } catch { /* Keep the local preference if Clerk is temporarily unavailable. */ }
  }, [user])
  const t = useCallback((value) => translate(activeLanguage, value), [activeLanguage])
  const value = useMemo(() => ({ language, setLanguage: setLanguagePreference, t }), [language, setLanguagePreference, t])
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}

export function useLocale() {
  return useContext(LocaleContext) || { language: 'en', setLanguage: () => {}, t: (value) => value }
}
