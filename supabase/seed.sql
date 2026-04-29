-- ============================================
-- EVENT DZ — Seed Data
-- ============================================

-- ============================================
-- WILAYAS (58 total)
-- ============================================
INSERT INTO wilayas (id, code, name_fr, name_ar, name_en) VALUES
(1,'01','Adrar','أدرار','Adrar'),
(2,'02','Chlef','الشلف','Chlef'),
(3,'03','Laghouat','الأغواط','Laghouat'),
(4,'04','Oum El Bouaghi','أم البواقي','Oum El Bouaghi'),
(5,'05','Batna','باتنة','Batna'),
(6,'06','Béjaïa','بجاية','Bejaia'),
(7,'07','Biskra','بسكرة','Biskra'),
(8,'08','Béchar','بشار','Bechar'),
(9,'09','Blida','البليدة','Blida'),
(10,'10','Bouira','البويرة','Bouira'),
(11,'11','Tamanrasset','تمنراست','Tamanrasset'),
(12,'12','Tébessa','تبسة','Tebessa'),
(13,'13','Tlemcen','تلمسان','Tlemcen'),
(14,'14','Tiaret','تيارت','Tiaret'),
(15,'15','Tizi Ouzou','تيزي وزو','Tizi Ouzou'),
(16,'16','Alger','الجزائر','Algiers'),
(17,'17','Djelfa','الجلفة','Djelfa'),
(18,'18','Jijel','جيجل','Jijel'),
(19,'19','Sétif','سطيف','Setif'),
(20,'20','Saïda','سعيدة','Saida'),
(21,'21','Skikda','سكيكدة','Skikda'),
(22,'22','Sidi Bel Abbès','سيدي بلعباس','Sidi Bel Abbes'),
(23,'23','Annaba','عنابة','Annaba'),
(24,'24','Guelma','قالمة','Guelma'),
(25,'25','Constantine','قسنطينة','Constantine'),
(26,'26','Médéa','المدية','Medea'),
(27,'27','Mostaganem','مستغانم','Mostaganem'),
(28,'28','M''Sila','المسيلة','M''Sila'),
(29,'29','Mascara','معسكر','Mascara'),
(30,'30','Ouargla','ورقلة','Ouargla'),
(31,'31','Oran','وهران','Oran'),
(32,'32','El Bayadh','البيض','El Bayadh'),
(33,'33','Illizi','إليزي','Illizi'),
(34,'34','Bordj Bou Arréridj','برج بوعريريج','Bordj Bou Arreridj'),
(35,'35','Boumerdès','بومرداس','Boumerdes'),
(36,'36','El Tarf','الطارف','El Tarf'),
(37,'37','Tindouf','تندوف','Tindouf'),
(38,'38','Tissemsilt','تيسمسيلت','Tissemsilt'),
(39,'39','El Oued','الوادي','El Oued'),
(40,'40','Khenchela','خنشلة','Khenchela'),
(41,'41','Souk Ahras','سوق أهراس','Souk Ahras'),
(42,'42','Tipaza','تيبازة','Tipaza'),
(43,'43','Mila','ميلة','Mila'),
(44,'44','Aïn Defla','عين الدفلى','Ain Defla'),
(45,'45','Naâma','النعامة','Naama'),
(46,'46','Aïn Témouchent','عين تموشنت','Ain Temouchent'),
(47,'47','Ghardaïa','غرداية','Ghardaia'),
(48,'48','Relizane','غليزان','Relizane'),
(49,'49','Timimoun','تيميمون','Timimoun'),
(50,'50','Bordj Badji Mokhtar','برج باجي مختار','Bordj Badji Mokhtar'),
(51,'51','Ouled Djellal','أولاد جلال','Ouled Djellal'),
(52,'52','Béni Abbès','بني عباس','Beni Abbes'),
(53,'53','In Salah','عين صالح','In Salah'),
(54,'54','In Guezzam','عين قزام','In Guezzam'),
(55,'55','Touggourt','تقرت','Touggourt'),
(56,'56','Djanet','جانت','Djanet'),
(57,'57','El M''Ghair','المغير','El M''Ghair'),
(58,'58','El Meniaa','المنيعة','El Meniaa')
ON CONFLICT DO NOTHING;

-- ============================================
-- CITIES (IDs match MAJOR_CITIES in src/data/wilayas.ts)
-- ============================================
INSERT INTO cities (id, wilaya_id, name_fr, name_ar, name_en) VALUES
(1,  16, 'Alger',           'الجزائر',        'Algiers'),
(2,  31, 'Oran',            'وهران',           'Oran'),
(3,  25, 'Constantine',     'قسنطينة',         'Constantine'),
(4,  23, 'Annaba',          'عنابة',           'Annaba'),
(5,  9,  'Blida',           'البليدة',         'Blida'),
(6,  5,  'Batna',           'باتنة',           'Batna'),
(7,  6,  'Béjaïa',          'بجاية',           'Bejaia'),
(8,  19, 'Sétif',           'سطيف',            'Setif'),
(9,  15, 'Tizi Ouzou',      'تيزي وزو',        'Tizi Ouzou'),
(10, 13, 'Tlemcen',         'تلمسان',          'Tlemcen'),
(11, 42, 'Tipaza',          'تيبازة',          'Tipaza'),
(12, 35, 'Boumerdès',       'بومرداس',         'Boumerdes'),
(13, 16, 'Bab Ezzouar',     'باب الزوار',      'Bab Ezzouar'),
(14, 16, 'Chéraga',         'الشراقة',         'Cheraga'),
(15, 16, 'Dar El Beïda',    'دار البيضاء',     'Dar El Beida'),
(16, 16, 'Bir Mourad Raïs', 'بئر مراد رايس',   'Bir Mourad Rais'),
(17, 16, 'El Harrach',      'الحراش',          'El Harrach'),
(18, 21, 'Skikda',          'سكيكدة',          'Skikda'),
(19, 24, 'Guelma',          'قالمة',           'Guelma'),
(20, 29, 'Mascara',         'معسكر',           'Mascara')
ON CONFLICT (id) DO UPDATE SET
  wilaya_id = EXCLUDED.wilaya_id,
  name_fr   = EXCLUDED.name_fr,
  name_ar   = EXCLUDED.name_ar,
  name_en   = EXCLUDED.name_en;

-- ============================================
-- EVENT CATEGORIES (18 categories)
-- ============================================
INSERT INTO event_categories (id, slug, name_fr, name_ar, name_en, icon, color) VALUES
(1,'hiking','Randonnée','المشي والتنزه','Hiking','🏔️','#16a34a'),
(2,'beach','Sortie plage','نزهة الشاطئ','Beach Trip','🏖️','#0ea5e9'),
(3,'football','Football','كرة القدم','Football','⚽','#22c55e'),
(4,'family','Famille','عائلي','Family','👨‍👩‍👧‍👦','#f59e0b'),
(5,'cultural','Culturel','ثقافي','Cultural','🎭','#8b5cf6'),
(6,'food','Gastronomie','أكل وطبخ','Food','🍽️','#ef4444'),
(7,'study','Études','دراسة وتعلم','Study','📚','#3b82f6'),
(8,'networking','Networking','تواصل مهني','Networking','🤝','#06b6d4'),
(9,'business','Business','أعمال','Business','💼','#1d4ed8'),
(10,'travel','Voyage','سفر ورحلات','Travel','✈️','#7c3aed'),
(11,'religious','Religieux','ديني ومجتمعي','Religious','🕌','#065f46'),
(12,'volunteering','Bénévolat','تطوع','Volunteering','💚','#059669'),
(13,'kids','Enfants','أطفال','Kids','🧒','#f97316'),
(14,'women','Femmes','نساء فقط','Women Only','👩','#ec4899'),
(15,'students','Étudiants','طلاب','Students','🎓','#6366f1'),
(16,'music','Musique','موسيقى وفنون','Music','🎵','#db2777'),
(17,'sports','Sports','رياضة','Sports','🏃','#dc2626'),
(18,'wedding','Mariage','أفراح','Wedding','💍','#d97706')
ON CONFLICT DO NOTHING;

-- ============================================
-- PLATFORM SETTINGS
-- ============================================
INSERT INTO platform_settings (key, value, description) VALUES
('platform_name', 'Event DZ', 'Nom de la plateforme'),
('platform_commission', '5', 'Commission plateforme (%)'),
('max_images_per_event', '5', 'Nombre maximum d''images par événement'),
('max_file_size_mb', '10', 'Taille maximale des fichiers (MB)'),
('maintenance_mode', 'false', 'Mode maintenance'),
('allow_registration', 'true', 'Autoriser les nouvelles inscriptions'),
('default_language', 'fr', 'Langue par défaut'),
('support_email', 'support@event-dz.com', 'Email de support'),
('whatsapp_support', '+213555000000', 'WhatsApp support')
ON CONFLICT (key) DO NOTHING;

-- ============================================
-- ORGANIZER SUBSCRIPTION PLANS
-- ============================================
INSERT INTO organizer_subscription_plans (name, slug, price_monthly, price_yearly, features, max_events_per_month, commission_rate, can_publish_directly, has_analytics, has_featured_placement) VALUES
(
  'Plan Gratuit', 'free', 0, 0,
  ARRAY['Jusqu''à 2 événements/mois', 'Outils de base', 'Chat participants', 'Page organisateur'],
  2, 7.00, false, false, false
),
(
  'Plan Pro', 'pro', 2900, 24900,
  ARRAY['Événements illimités', 'Publication directe', 'Analytics avancées', 'Mise en avant prioritaire', 'Support prioritaire', 'Export CSV', 'Badge Pro'],
  NULL, 3.00, true, true, true
)
ON CONFLICT (slug) DO NOTHING;

-- ============================================
-- SAMPLE EVENTS (20 events with realistic data)
-- ============================================
-- Note: These need real user IDs to be inserted.
-- Run after creating organizer accounts.
-- Below is the structure for reference — use the admin panel to create.

/*
SAMPLE EVENTS TO CREATE VIA ADMIN:

1. Randonnée Chréa - Wilaya 9 (Blida) - Catégorie 1 (Randonnée) - 2000 DZD
2. Sortie plage Tipaza - Wilaya 42 - Catégorie 2 (Plage) - Gratuit
3. Match football Alger Centre - Wilaya 16 - Catégorie 3 - Gratuit
4. Networking entrepreneurs Oran - Wilaya 31 - Catégorie 8 - 500 DZD
5. Journée familiale Béjaïa - Wilaya 6 - Catégorie 4 - 1000 DZD
6. Voyage Constantine - Wilaya 25 - Catégorie 10 - 3500 DZD
7. Soirée couscous traditionnelle - Wilaya 16 - Catégorie 6 - 800 DZD
8. Women-only fitness day - Wilaya 16 - Catégorie 14 - 500 DZD
9. Étudiants meetup Bab Ezzouar - Wilaya 16 - Catégorie 15 - Gratuit
10. Volunteer cleanup day - Wilaya 42 - Catégorie 12 - Gratuit
11. Randonnée Djurdjura - Wilaya 15 - Catégorie 1 - 1500 DZD
12. Concert musique chaabi - Wilaya 16 - Catégorie 16 - 1200 DZD
13. Tournoi football 5x5 Oran - Wilaya 31 - Catégorie 3 - 500 DZD
14. Atelier cuisine algérienne - Wilaya 16 - Catégorie 6 - 600 DZD
15. Voyage Tassili Djanet - Wilaya 56 - Catégorie 10 - 15000 DZD
16. Forum startup Alger - Wilaya 16 - Catégorie 9 - 1000 DZD
17. Fête de l'Aïd en famille - Wilaya 16 - Catégorie 4 - Gratuit
18. Marché artisanat Tlemcen - Wilaya 13 - Catégorie 5 - Gratuit
19. Cours natation Annaba - Wilaya 23 - Catégorie 17 - 2000 DZD
20. Meetup tech Constantine - Wilaya 25 - Catégorie 9 - Gratuit
*/
