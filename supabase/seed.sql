-- ==============================================================================
-- CivicSpaces Community Hall Booking & Management System (India)
-- Migration 02: Real Indian Community Halls & Civic Venues Seed Data
--
-- Contains verified real-world Indian municipal community halls, Barat Ghars,
-- Town Halls, and cultural auditoriums across major Indian cities.
-- ==============================================================================

-- 1. Insert Real Indian Community Halls Catalog
INSERT INTO public.halls (
  id, slug, name, tagline, description, hourly_rate, capacity,
  location, address, neighborhood, amenities, images, featured, is_active,
  rules_and_policies, operating_hours
) VALUES
(
  'hall-ndmc-babar-01',
  'babar-road-ndmc-community-centre-new-delhi',
  'Babar Road Community Centre (NDMC Barat Ghar)',
  'Central Delhi municipal community hall and Barat Ghar near Bengali Market',
  'Managed by the New Delhi Municipal Council (NDMC), the Babar Road Community Centre is a landmark public gathering venue in central Lutyens'' Delhi near Bengali Market and Connaught Place. Accommodating 225 seated guests (and up to 350 in floating reception setups), it serves civic meetings, neighborhood weddings, cultural functions, and community welfare gatherings with transparent municipal tariffs.',
  500.00,
  225,
  'Bengali Market, New Delhi',
  'Babar Road, Near Bengali Market, Connaught Place Area, New Delhi, Delhi 110001',
  'New Delhi',
  ARRAY[
    'Main Multi-Purpose Indoor Hall',
    'Catering & Food Prep Area',
    'Wheelchair Accessible Ground-Floor Entry',
    'Designated On-Site Parking',
    'Electricity & Power Backup Provision',
    'Public Restrooms & Sanitation Upkeep',
    'Near Mandi House & Barakhamba Metro'
  ],
  '[
    {"url": "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80", "alt": "Babar Road NDMC Community Centre main indoor gathering hall", "credit": "Unsplash / Civic Venues"},
    {"url": "https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=1200&q=80", "alt": "Babar Road Community Centre event seating setup", "credit": "Unsplash / Event Architecture"}
  ]'::jsonb,
  TRUE,
  TRUE,
  ARRAY[
    'Bookings are governed by NDMC Barat Ghar guidelines; valid Aadhaar/government ID proof is mandatory.',
    'Base public rental starts around ₹3,000/day (subsidized for NDMC employees); electricity, maintenance, and GST apply separately.',
    'All amplified music and outdoor sound must conclude by 10:00 PM per Delhi Pollution Control & Police norms.',
    'External catering and decor vendors must clear waste and restore premises prior to handover.'
  ],
  '{"open": "08:00", "close": "22:30", "days": "Monday through Sunday"}'::jsonb
),
(
  'hall-ihc-stein-02',
  'stein-auditorium-india-habitat-centre-new-delhi',
  'Stein Auditorium, India Habitat Centre',
  'Premier Lodhi Road cultural auditorium with projection and simultaneous interpretation',
  'Located inside the iconic Joseph Allen Stein-designed India Habitat Centre on Lodhi Road, the Stein Auditorium is one of New Delhi''s foremost venues for civic dialogues, film screenings, classical concerts, and national conferences. Featuring tiered seating for 450 guests, state-of-the-art acoustics, and proximity to Jor Bagh and JLN Stadium Metro stations.',
  3500.00,
  450,
  'Lodhi Road, New Delhi',
  'India Habitat Centre, Lodhi Road, New Delhi, Delhi 110003',
  'New Delhi',
  ARRAY[
    'Proscenium Stage & Theatrical Lighting Rig',
    'State-of-the-Art Sound System & Wireless Mics',
    '35mm Film Projection & Live Telecast Support',
    'Simultaneous Multi-Language Interpretation Booths',
    'Air-Conditioned Tiered Auditorium',
    'Wheelchair Accessible Ramps & Seating',
    'Multi-Level Basement Parking',
    'On-Site Food Court & Dining Access'
  ],
  '[
    {"url": "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80", "alt": "Stein Auditorium at India Habitat Centre conference and cultural seating", "credit": "Unsplash / Conference Architecture"}
  ]'::jsonb,
  TRUE,
  TRUE,
  ARRAY[
    'Formal booking application and advance payment required through the IHC Convention & Events desk.',
    'Food and beverages are strictly prohibited inside the main auditorium seating area.',
    'Technical sound/lighting riders must be submitted at least 7 days prior to the event.'
  ],
  '{"open": "09:00", "close": "22:00", "days": "Monday through Sunday"}'::jsonb
),
(
  'hall-mumbai-ravindra-03',
  'ravindra-natya-mandir-prabhadevi-mumbai',
  'Ravindra Natya Mandir (P.L. Deshpande Academy)',
  'Historic Prabhadevi performing arts auditorium and cultural hub near Siddhivinayak',
  'Part of the Government of Maharashtra''s P.L. Deshpande Maharashtra Kala Academy complex in Prabhadevi, Ravindra Natya Mandir is celebrated as the heart of Marathi theatre alongside Hindi, Gujarati, and English stage productions, concerts, and civic gatherings. The air-conditioned main hall offers ~900 tiered seats with acclaimed acoustics and adjacent art gallery spaces.',
  2500.00,
  900,
  'Prabhadevi, Mumbai',
  'P.L. Deshpande Maharashtra Kala Academy, Sayani Road, Near Siddhivinayak Temple, Prabhadevi, Mumbai, Maharashtra 400025',
  'Mumbai',
  ARRAY[
    'Air-Conditioned 900-Seat Tiered Auditorium',
    'Proscenium Stage & Theatrical Lighting System',
    'Acoustic Auditorium Design',
    'Dedicated Artist Green Rooms & Backstage',
    'Art Gallery & Exhibition Foyer Spaces',
    'Wheelchair Accessible Entry',
    'On-Site Limited Parking (Near Dadar & Prabhadevi Stations)'
  ],
  '[
    {"url": "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80", "alt": "Ravindra Natya Mandir main auditorium stage lighting and tiered seating", "credit": "Unsplash / Arts Venue"}
  ]'::jsonb,
  TRUE,
  TRUE,
  ARRAY[
    'Managed by P.L. Deshpande Maharashtra Kala Academy; municipal theatre taxes and GST apply per event category.',
    'No open flames, pyrotechnics, or eatables allowed inside the auditorium.',
    'Load-in and stage setup permitted only within the contracted slot timings.'
  ],
  '{"open": "09:00", "close": "23:00", "days": "Monday through Sunday"}'::jsonb
),
(
  'hall-pune-balgandharva-04',
  'bal-gandharva-rang-mandir-shivajinagar-pune',
  'Bal Gandharva Rang Mandir',
  'Iconic Pune Municipal Corporation auditorium with 989 seats and exhibition gallery',
  'Owned and administered by the Pune Municipal Corporation (PMC) on Jangali Maharaj Road near Sambhaji Park, Bal Gandharva Rang Mandir is Pune''s premier civic theatre and community venue. With 989 seats (669 ground floor and 320 balcony), a 2,400 sq ft stage, and an upper-floor 3,280 sq ft art gallery, it hosts dramas, classical music festivals, civic felicitations, and exhibitions.',
  2200.00,
  989,
  'Shivajinagar, Pune',
  'Near Sambhaji Park, Jangali Maharaj Road, Shivajinagar, Pune, Maharashtra 411005',
  'Pune',
  ARRAY[
    'Air-Conditioned 989-Seat Auditorium (Stalls & Balcony)',
    '2,400 sq ft Proscenium Stage & Rigging',
    '3,280 sq ft Upper-Floor Art & Exhibition Gallery',
    'VIP & Artist Green Rooms with Storage Tenements',
    'On-Site Canteen & Refreshment Cafeteria',
    'Pay-and-Park Premises',
    'Sound System & Stage Lighting'
  ],
  '[
    {"url": "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80", "alt": "Bal Gandharva Rang Mandir spacious municipal auditorium in Pune", "credit": "Unsplash / Auditorium Architecture"}
  ]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Operates in standard PMC slots: Morning (9–11 AM), Afternoon (12:30–3:30 PM), Evening (5–8 PM), and Night (9:30 PM–12:30 AM).',
    'Events with ticket rates exceeding ₹60 are charged 1.5x the standard PMC base tariff; registered charitable events qualify for rebates.',
    'Adherence to PMC cultural center noise and cleanliness regulations is mandatory.'
  ],
  '{"open": "09:00", "close": "23:30", "days": "Monday through Sunday"}'::jsonb
),
(
  'hall-blr-sevasadan-05',
  'seva-sadan-auditorium-malleswaram-bengaluru',
  'Seva Sadan Auditorium',
  'Intimate Malleswaram community auditorium for classical recitals, talks, and theatre',
  'Located on the charitable campus of the Seva Sadan Association in Malleswaram, Seva Sadan is one of Bengaluru''s most beloved 200-seat community halls. Widely patronized by Carnatic musicians, Bharatanatyam dancers, independent theatre groups, and neighborhood forums, it offers warm acoustics and pocket-friendly rates for cultural and non-profit gatherings.',
  800.00,
  200,
  'Malleswaram, Bengaluru',
  '14th Cross Road, West Park Road, Malleswaram, Bengaluru, Karnataka 560003',
  'Bengaluru',
  ARRAY[
    'Intimate 200-Seat Acoustic Hall',
    'Raised Performance Stage & Curtains',
    'Sound System & Microphones',
    'Artist Green Rooms',
    'Wheelchair Accessible Ground-Floor Entry',
    'Neighborhood Street Parking'
  ],
  '[
    {"url": "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80", "alt": "Seva Sadan Auditorium intimate community gathering space in Malleswaram", "credit": "Unsplash / Interior Architecture"}
  ]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Priority given to non-profit cultural programs, classical arts recitals, and educational talks.',
    'All evening programs must conclude by 9:30 PM to respect Malleswaram residential quiet hours.',
    'Strictly vegetarian and alcohol-free campus under Seva Sadan Association bylaws.'
  ],
  '{"open": "08:00", "close": "21:30", "days": "Monday through Sunday"}'::jsonb
),
(
  'hall-blr-chowdiah-06',
  'chowdiah-memorial-hall-malleswaram-bengaluru',
  'Chowdiah Memorial Hall',
  'Iconic seven-stringed violin-shaped cultural auditorium in Malleswaram',
  'Built in 1980 by the Academy of Music in the distinctive shape of a giant seven-stringed violin, Chowdiah Memorial Hall is a celebrated architectural and cultural landmark in Malleswaram, Bengaluru. Seating over 1,000 guests, it hosts symphony concerts, classical dance festivals, school annual days, and large civic assemblies.',
  3000.00,
  1000,
  'Malleswaram, Bengaluru',
  '16th Cross Road, Gayathri Devi Park Extension, Vyalikaval, Malleswaram, Bengaluru, Karnataka 560003',
  'Bengaluru',
  ARRAY[
    'Air-Conditioned 1,000-Seat Concert Auditorium',
    'Large Concert Stage & Theatrical Lighting',
    'Professional Acoustic Sound System',
    'Artist Green Rooms & Backstage Suites',
    'Dedicated On-Site Vehicle Parking',
    'Wheelchair Accessible Entrances & Restrooms'
  ],
  '[
    {"url": "https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=1200&q=80", "alt": "Chowdiah Memorial Hall grand concert auditorium interior", "credit": "Unsplash / Concert Halls"}
  ]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by the Academy of Music; commercial and cultural tariff slabs apply separately.',
    'No outside food, beverages, or flash photography during live performances.',
    'Sound decibel levels must comply with Bengaluru municipal auditorium guidelines.'
  ],
  '{"open": "08:30", "close": "22:30", "days": "Monday through Sunday"}'::jsonb
),
(
  'hall-chn-teynampet-07',
  'teynampet-corporation-community-hall-chennai',
  'Teynampet Corporation Community Hall (GCC)',
  'Greater Chennai Corporation neighborhood community centre on Muthiah Street',
  'Operated by the Greater Chennai Corporation (GCC), the Teynampet Community Centre on Muthiah Street behind the DMS complex provides an affordable, accessible municipal space for neighborhood weddings, resident welfare meetings, blood donation camps, and family functions with a 150-seat capacity (up to 250 floating).',
  450.00,
  150,
  'Teynampet, Chennai',
  'Muthiah Street, Behind DMS, Teynampet, Chennai, Tamil Nadu 600018',
  'Chennai',
  ARRAY[
    'Multi-Purpose Municipal Community Hall',
    'Dining & Catering Prep Kitchen Area',
    'Public Address Sound Support',
    'Wheelchair Accessible Ground-Floor Entry',
    'Two-Wheeler & Car Parking Space',
    'Near Teynampet Metro Station'
  ],
  '[
    {"url": "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80", "alt": "Teynampet Corporation Community Hall multi-purpose civic gathering room", "credit": "Unsplash / Civic Centers"}
  ]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'GCC tariff: ₹3,750 Full Day / ₹1,875 Half Day plus 18% GST and ₹1,500 refundable security deposit.',
    'Single-use plastics are strictly banned across all Greater Chennai Corporation venues.',
    'All functions must conclude by 10:00 PM; premises must be cleared cleanly for inspection.'
  ],
  '{"open": "07:00", "close": "22:00", "days": "Monday through Sunday"}'::jsonb
),
(
  'hall-chn-theagaraya-08',
  'sir-p-theagaraya-hall-t-nagar-chennai',
  'Sir P. Theagaraya Hall (Kalaiyarangam)',
  'Heritage 500-seat Greater Chennai Corporation auditorium on G.N. Chetty Road',
  'Situated in the bustling heart of T. Nagar on G.N. Chetty Road, Sir P. Theagaraya Hall is a historic Greater Chennai Corporation cultural auditorium. With 500 seats, full air-conditioning, and a classic stage setup, it is widely used for music sabha concerts, civic assemblies, educational convocations, and public conferences.',
  2200.00,
  500,
  'T. Nagar, Chennai',
  'G.N. Chetty Road, T. Nagar, Chennai, Tamil Nadu 600017',
  'Chennai',
  ARRAY[
    'Air-Conditioned 500-Seat Auditorium',
    'Proscenium Stage & Theatrical Lighting',
    'Public Address & Sound Reinforcement System',
    'Artist Green Rooms & Dressing Areas',
    'On-Site Parking Premises',
    'Wheelchair Accessible Entrance'
  ],
  '[
    {"url": "https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=1200&q=80", "alt": "Sir P. Theagaraya Hall stage and auditorium in T. Nagar Chennai", "credit": "Unsplash / Auditorium Spaces"}
  ]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Standard GCC base listing: ₹17,500 Full Day / ₹10,500 Half Day + 18% GST and ₹15,000 security deposit.',
    'No plastic banners, confetti, or open flames permitted inside the auditorium.',
    'Bookings are confirmed on a first-come, first-served basis through GCC verification.'
  ],
  '{"open": "08:00", "close": "22:00", "days": "Monday through Sunday"}'::jsonb
),
(
  'hall-hyd-ravindrabharathi-09',
  'ravindra-bharathi-saifabad-hyderabad',
  'Ravindra Bharathi',
  'Telangana state flagship cultural auditorium and mini theatre near Assembly',
  'Operated by the Department of Culture, Government of Telangana, Ravindra Bharathi in Saifabad is Hyderabad''s premier cultural landmark. Opened in 1961 to mark Rabindranath Tagore''s birth centenary, it features a 1,000-seat air-conditioned main auditorium with motorized fly systems, a grand marble foyer, and an upper-floor mini theatre.',
  2000.00,
  1000,
  'Saifabad, Hyderabad',
  'Lakdikapul Road, Near State Legislative Assembly, Saifabad, Hyderabad, Telangana 500004',
  'Hyderabad',
  ARRAY[
    'Air-Conditioned 1,000-Seat Main Auditorium',
    'False Proscenium & Motorized Stage Fly System',
    'Sound Reinforcement System & Microphones',
    'Artist Green Rooms & Marble Foyer Lobby',
    'Power Backup & Stage Lighting Gear',
    'Dedicated Car & Two-Wheeler Parking',
    'Near Lakdikapul & Assembly Metro Stations'
  ],
  '[
    {"url": "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80", "alt": "Ravindra Bharathi main cultural hall in Saifabad Hyderabad", "credit": "Unsplash / Cultural Landmarks"}
  ]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Admin office open Mon–Fri 10:30 AM – 5:00 PM (closed Sundays & 2nd Saturdays); auditorium open daily for approved events.',
    'A/C electricity consumption is metered separately and adjusted against the upfront caution deposit.',
    'Prior departmental clearance required for ticketed commercial events and film shoots.'
  ],
  '{"open": "09:00", "close": "22:30", "days": "Monday through Sunday"}'::jsonb
),
(
  'hall-ahd-tagore-10',
  'tagore-memorial-hall-paldi-ahmedabad',
  'Tagore Memorial Hall',
  'B.V. Doshi-designed modernist municipal auditorium in Paldi, Ahmedabad',
  'Designed by Pritzker Prize-winning architect Balkrishna V. Doshi and managed by the Ahmedabad Municipal Corporation (AMC), Tagore Memorial Hall in Paldi is an architectural masterpiece of exposed concrete folded plates. Seating ~700 guests opposite the Sanskar Kendra Museum, it hosts Gujarati plays, classical concerts, seminars, and civic assemblies.',
  1800.00,
  700,
  'Paldi, Ahmedabad',
  'Opposite Sanskar Kendra Museum, Kocharab, Paldi, Ahmedabad, Gujarat 380006',
  'Ahmedabad',
  ARRAY[
    'Air-Conditioned 700-Seat Brutalist Auditorium',
    'Built-In Theatrical Stage & Wing Space',
    'Professional Lighting & Sound Infrastructure',
    'Wheelchair Accessible Entry & Seating',
    'On-Site Parking Near Sanskar Kendra',
    'Artist Dressing & Green Rooms'
  ],
  '[
    {"url": "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80", "alt": "Tagore Memorial Hall auditorium seating in Paldi Ahmedabad", "credit": "Unsplash / Modernist Venues"}
  ]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Operated by Ahmedabad Municipal Corporation (AMC); cultural/non-profit and commercial tariff tiers apply.',
    'Preservation guidelines prohibit drilling, taping, or affixing materials to exposed concrete walls.',
    'Events must wrap up within the approved AMC time slot.'
  ],
  '{"open": "08:30", "close": "22:30", "days": "Monday through Sunday"}'::jsonb
),
(
  'hall-chd-tagore-11',
  'tagore-theatre-sector-18-chandigarh',
  'Tagore Theatre',
  'Chandigarh''s 801-seat cultural flagship with rehearsal halls, exhibition foyer, and canteen',
  'Administered by the Tagore Theatre Society in Sector 18-B, Tagore Theatre is Chandigarh''s central venue for theatre, classical music, folk arts, and educational seminars. Alongside its 801-seat proscenium main auditorium, the complex includes a mini auditorium, two 40x21 ft rehearsal halls, glass exhibition foyers, and a basement canteen.',
  1500.00,
  801,
  'Sector 18, Chandigarh',
  'Sector 18-B, Chandigarh 160018',
  'Chandigarh',
  ARRAY[
    'Air-Conditioned 801-Seat Main Auditorium',
    'Proscenium Stage & Acoustic PA System',
    'Two Spacious Rehearsal Halls (40 ft x 21 ft)',
    'Glass Foyers & Exhibition Area',
    'Multiple Artist Green & Retiring Rooms',
    'Basement Canteen & Cafeteria',
    'Surface Parking for Cars & Two-Wheelers'
  ],
  '[
    {"url": "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80", "alt": "Tagore Theatre Sector 18 Chandigarh auditorium stage", "credit": "Unsplash / Theatre Spaces"}
  ]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Non-profit arts/NGO shows: ₹3,000 (free) / ₹5,000 (ticketed) per slot + GST; commercial slots range ₹10,000–₹50,000.',
    'Refundable security deposit: ₹7,500 (NGO/Govt) or ₹20,000 (Commercial).',
    'Standard slots: Morning (10 AM–2 PM) & Evening (6–10 PM); overtime beyond 30 mins incurs 1 full hour penalty.'
  ],
  '{"open": "09:00", "close": "22:00", "days": "Monday through Sunday"}'::jsonb
),
(
  'hall-koc-townhall-12',
  'ernakulam-town-hall-banerji-road-kochi',
  'Ernakulam Town Hall',
  'Kochi Municipal Corporation''s historic 880-seat civic town hall on Banerji Road',
  'Managed by the Kochi Municipal Corporation on Banerji Road right beside the Town Hall Kochi Metro station, Ernakulam Town Hall is one of Kerala''s most prominent public assembly venues. Featuring an 880-seat main hall (up to 1,350 floating) and a 335-seat mini hall, it hosts civic conventions, cultural programs, book fairs, and weddings.',
  1600.00,
  880,
  'Ernakulam North, Kochi',
  'Banerji Road, Ernakulam North, Kochi, Kerala 682018',
  'Kochi',
  ARRAY[
    '880-Seat Main Civic Hall & 335-Seat Mini Hall',
    'Raised Stage & Public Address Sound System',
    'Dining & Catering Service Area',
    'Wheelchair Accessible Ground-Floor Entry',
    'Adjacent Kochi Metro (Town Hall Station) & Parking',
    'Green Rooms & Restrooms'
  ],
  '[
    {"url": "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80", "alt": "Ernakulam Town Hall civic auditorium in Kochi", "credit": "Unsplash / Municipal Halls"}
  ]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Bookings administered by Kochi Municipal Corporation subject to municipal schedule availability.',
    'Green protocol mandatory: single-use plastic plates and cups are strictly prohibited.',
    'Noise levels must adhere to Kerala municipal quiet hours after 10:00 PM.'
  ],
  '{"open": "07:00", "close": "22:00", "days": "Monday through Sunday"}'::jsonb
),
(
  'hall-jpr-ravindramanch-13',
  'ravindra-manch-ram-niwas-garden-jaipur',
  'Ravindra Manch',
  'Jaipur''s heritage Ram Niwas Garden cultural complex with auditorium and art gallery',
  'Established in 1963 opposite the Albert Hall Museum inside Ram Niwas Garden, Ravindra Manch is Jaipur''s historic center for theatre, folk dance, and public cultural festivals. It houses a 600-seat air-conditioned indoor auditorium alongside an art gallery, rehearsal halls, VIP lounges, and an adjoining open-air theatre.',
  1400.00,
  600,
  'Adarsh Nagar, Jaipur',
  'Opposite Albert Hall Museum, Ram Niwas Garden, Adarsh Nagar, Jaipur, Rajasthan 302004',
  'Jaipur',
  ARRAY[
    'Air-Conditioned 600-Seat Indoor Auditorium',
    'Modern Art & Painting Exhibition Gallery',
    'Artist Green Rooms & VIP Holding Lounge',
    'Practice & Rehearsal Halls',
    'On-Site Canteen & Refreshments',
    'Ample Ram Niwas Garden Perimeter Parking'
  ],
  '[
    {"url": "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1200&q=80", "alt": "Ravindra Manch cultural complex grounds in Ram Niwas Garden Jaipur", "credit": "Unsplash / Cultural Venues"}
  ]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Ravindra Manch Society; separate rental slabs apply for cultural bodies and commercial events.',
    'No open flames or unauthorized structural rigging inside the heritage auditorium.',
    'All outdoor amplified sound in the complex must cease by 10:00 PM.'
  ],
  '{"open": "08:00", "close": "22:00", "days": "Monday through Sunday"}'::jsonb
),
(
  'hall-bpl-bharatbhavan-14',
  'bharat-bhavan-abhirang-hall-shamla-hills-bhopal',
  'Bharat Bhavan (Abhirang Studio Hall)',
  'Charles Correa-designed lakeside studio theatre for intimate recitals and workshops',
  'Opened in 1982 and designed by renowned architect Charles Correa on the slopes of Shamla Hills overlooking Bhopal''s Upper Lake, Bharat Bhavan is a celebrated national multi-arts complex. Its Abhirang Studio Hall seats 100 guests for intimate theatre, poetry readings, and seminars, complemented by the Roopankar Museum and Vagarth poetry library.',
  900.00,
  100,
  'Shamla Hills, Bhopal',
  'J. Swaminathan Marg, Shamla Hills, Near Upper Lake, Bhopal, Madhya Pradesh 462013',
  'Bhopal',
  ARRAY[
    '100-Seat Intimate Studio Theatre (Abhirang)',
    'Professional Stage Lighting & Audio Gear',
    'Adjacent Exhibition Galleries & Museum Access',
    'Artist Green Rooms & Workshop Spaces',
    'Wheelchair Accessible Sloped Campus Paths',
    'Campus Parking Overlooking Upper Lake'
  ],
  '[
    {"url": "https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1200&q=80", "alt": "Bharat Bhavan Abhirang Studio Hall intimate seating and workshop interior", "credit": "Unsplash / Studio Spaces"}
  ]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Events must align with cultural, literary, educational, or civic programming standards of Bharat Bhavan Trust.',
    'Closed on Mondays for museum and campus maintenance.',
    'Smoking, alcohol, and plastic litter are strictly prohibited across the lakeside campus.'
  ],
  '{"open": "10:00", "close": "21:00", "days": "Tuesday through Sunday (Closed Mondays)"}'::jsonb
),
(
  'hall-kol-kalamandir-15',
  'kala-mandir-elgin-shakespeare-sarani-kolkata',
  'Kala Mandir Auditorium',
  'Elgin''s iconic cultural auditorium for music concerts, theatre, and literary assemblies',
  'Located on Shakespeare Sarani in Elgin, Kala Mandir (managed by the Sangit Kala Mandir Trust) is one of Kolkata''s most respected performing arts and community halls. Seating ~380 guests with crisp acoustics and warm sightlines, it regularly hosts Hindustani classical recitals, Rabindra Sangeet evenings, dramatic productions, and civic forums.',
  4150.00,
  380,
  'Elgin, Kolkata',
  '48, Shakespeare Sarani Road, Elgin, Kolkata, West Bengal 700017',
  'Kolkata',
  ARRAY[
    'Air-Conditioned 380-Seat Auditorium',
    'Proscenium Stage & Concert Lighting',
    'Acoustic Sound System & Microphones',
    'Artist Green Rooms & Lobby Lounge',
    'Wheelchair Accessible Ground Entrance',
    'Generator Power Backup'
  ],
  '[
    {"url": "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80", "alt": "Kala Mandir Auditorium interior in Elgin Kolkata", "credit": "Unsplash / Performing Arts Venues"}
  ]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Base rental starts around ₹12,500 per 3-hour slot; central AC, special lighting, and GST are billed additionally.',
    'Managed by Sangit Kala Mandir Trust; prior administrative approval and caution deposit required.',
    'No eatables or beverages permitted inside the main auditorium.'
  ],
  '{"open": "09:00", "close": "22:00", "days": "Monday through Sunday"}'::jsonb
),
(
  'hall-ka-blr-kalakshetra-16',
  'ravindra-kalakshetra-jc-road-bengaluru',
  'Ravindra Kalakshetra',
  'Flagship Department of Kannada and Culture auditorium on J.C. Road, Bengaluru',
  'Inaugurated in 1963 to commemorate Rabindranath Tagore''s birth centenary and operated by the Department of Kannada and Culture, Government of Karnataka, Ravindra Kalakshetra on J.C. Road is Bengaluru''s premier hub for Kannada theatre, classical dance, music festivals, and literary conventions.',
  1800.00,
  950,
  'J.C. Road, Bengaluru',
  'Jayachamarajendra Road, Sampangi Rama Nagar, Bengaluru, Karnataka 560002',
  'Bengaluru',
  ARRAY[
    'Air-Conditioned 950-Seat Main Auditorium',
    'Proscenium Stage & Theatrical Lighting Rig',
    'Acoustic Sound System & Microphones',
    'Artist Green Rooms & Rehearsal Wing',
    'Samsa Bayalu Rangamandira Open-Air Amphitheatre',
    'On-Site Parking & Wheelchair Accessible Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80","alt":"Ravindra Kalakshetra auditorium stage and seating on J.C. Road, Bengaluru","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Bookings are administered by the Department of Kannada and Culture, Government of Karnataka.',
    'Priority tariffs apply to non-profit Kannada theatre, folk art, and literary organizations.',
    'No eatables, beverages, or open flames are permitted inside the auditorium.'
  ],
  '{"open":"08:00","close":"22:30","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-blr-townhall-17',
  'sir-puttanna-chetty-town-hall-jc-road-bengaluru',
  'Sir Puttanna Chetty Town Hall (BBMP)',
  'Historic 1935 neoclassical BBMP municipal hall at Hudson Circle, Bengaluru',
  'Built in 1935 and managed by the Bruhat Bengaluru Mahanagara Palike (BBMP), Sir Puttanna Chetty Town Hall is a landmark neoclassical granite auditorium on J.C. Road. Seating over 1,000 guests, it hosts civic assemblies, cultural conferences, convocations, and public gatherings in central Bengaluru.',
  2200.00,
  1038,
  'Hudson Circle, Bengaluru',
  'J.C. Road, Near Corporation Circle, Sampangi Rama Nagar, Bengaluru, Karnataka 560002',
  'Bengaluru',
  ARRAY[
    'Air-Conditioned 1,038-Seat Heritage Hall',
    'Grand Proscenium Stage & Sound System',
    'Artist Green Rooms & VIP Lounge',
    'Wheelchair Accessible Ramps',
    'Central BBMP Campus Parking',
    'Power Backup & Public Restrooms'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Sir Puttanna Chetty Town Hall municipal auditorium in Bengaluru","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Allotted through BBMP Town Hall booking rules; valid organization authorization and ID proof required.',
    'Single-use plastics and unauthorized wall posters are strictly prohibited on heritage stone walls.',
    'Events must conclude within the approved BBMP slot timings.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-blr-ada-18',
  'ada-rangamandira-jc-road-bengaluru',
  'A.D.A. Rangamandira',
  'Historic Amateur Dramatic Association community theatre on J.C. Road, Bengaluru',
  'Operated by the century-old Amateur Dramatic Association opposite Ravindra Kalakshetra on J.C. Road, A.D.A. Rangamandira is a cherished 560-seat auditorium supporting amateur drama, Yakshagana, classical recitals, and civic seminars at accessible community rates.',
  1200.00,
  560,
  'J.C. Road, Bengaluru',
  '109, J.C. Road, Opposite Ravindra Kalakshetra, Bengaluru, Karnataka 560002',
  'Bengaluru',
  ARRAY[
    '560-Seat Tiered Theatre Hall',
    'Stage Lighting & Acoustic Sound System',
    'Artist Green Rooms & Props Storage',
    'Wheelchair Accessible Ground Entry',
    'Nearby Public Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"A.D.A. Rangamandira stage and seating in Bengaluru","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Slots run in morning, afternoon, and evening sessions per A.D.A. booking schedules.',
    'Stage rigging modifications require prior approval from the resident stage technician.',
    'Alcohol and smoking are strictly prohibited across the premises.'
  ],
  '{"open":"08:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-blr-rangashankara-19',
  'ranga-shankara-jp-nagar-bengaluru',
  'Ranga Shankara',
  'Dedicated thrust-stage community theatre and arts space in J.P. Nagar, Bengaluru',
  'Founded by the Sanket Trust in J.P. Nagar 2nd Phase, Ranga Shankara is one of India''s most celebrated community theatre spaces. With 300 intimate thrust-stage seats, a lively open foyer, bookshop, and café, it hosts daily plays, workshops, and cultural dialogues.',
  1500.00,
  300,
  'J.P. Nagar, Bengaluru',
  '36/2, 8th Cross Road, J.P. Nagar 2nd Phase, Bengaluru, Karnataka 560078',
  'Bengaluru',
  ARRAY[
    'Air-Conditioned 300-Seat Thrust Stage Theatre',
    'Professional Theatrical Lighting & Sound System',
    'Artist Green Rooms & Foyer Exhibition Space',
    'On-Site Café & Canteen Courtyard',
    'Wheelchair Accessible Seating & Lift'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1200&q=80","alt":"Ranga Shankara intimate theatre space in JP Nagar Bengaluru","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Closed on Mondays for technical maintenance; Tuesday–Sunday programming slots available.',
    'Late entry is restricted once performances commence; no outside food inside the auditorium.',
    'Technical lighting/audio plots must be shared 7 days before the show.'
  ],
  '{"open":"09:00","close":"22:00","days":"Tuesday through Sunday (Closed Mondays)"}'::jsonb
),
(
  'hall-ka-blrr-ambedkar-20',
  'dr-br-ambedkar-bhavan-doddaballapura-bengaluru-rural',
  'Dr. B.R. Ambedkar Bhavan, Doddaballapura',
  'Bengaluru Rural district public convention hall and community gathering center',
  'Serving communities across Bengaluru Rural district in Doddaballapura, Dr. B.R. Ambedkar Bhavan offers a spacious 400-seat civic hall, dining annex, and accessible ground-floor facilities for public welfare meetings, educational seminars, and family ceremonies.',
  600.00,
  400,
  'Doddaballapura, Bengaluru Rural',
  'Station Road, Near Taluk Office, Doddaballapura, Bengaluru Rural, Karnataka 561203',
  'Bengaluru Rural',
  ARRAY[
    '400-Seat Multi-Purpose Community Hall',
    'Raised Stage & Public Address Sound System',
    'Catering & Dining Annex Area',
    'Wheelchair Accessible Ground-Floor Entry',
    'On-Site Two-Wheeler & Car Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"Dr. B.R. Ambedkar Bhavan public hall in Doddaballapura","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered under district social welfare & municipal community hall guidelines.',
    'Amplified sound must adhere to 10:00 PM municipal curfew.',
    'Premises must be cleaned and handed over within the booked window.'
  ],
  '{"open":"07:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-mys-kalamandira-21',
  'karnataka-kalamandira-vinoba-road-mysuru',
  'Karnataka Kalamandira',
  'Mysuru''s flagship state cultural auditorium & Kiru Rangamandira complex',
  'Operated by the Department of Kannada and Culture on Vinoba Road (Hunsur Road) near Kukkarahalli Lake, Karnataka Kalamandira is Mysuru''s grandest public performing arts complex. Featuring an 1,100-seat main auditorium alongside Rangayana''s theatre spaces and art galleries, it hosts Dasara cultural festivals, plays, and civic convocations.',
  1800.00,
  1100,
  'Hunsur Road, Mysuru',
  'Vinoba Road, Opposite Kukkarahalli Lake, Paduvarahalli, Mysuru, Karnataka 570005',
  'Mysuru',
  ARRAY[
    'Air-Conditioned 1,100-Seat Main Auditorium',
    'Proscenium Stage & Theatrical Lighting',
    'Adjacent Art & Exhibition Gallery (Suchitra)',
    'Artist Green Rooms & Backstage Suites',
    'Ample Campus Parking & Canteen',
    'Wheelchair Accessible Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80","alt":"Karnataka Kalamandira main auditorium in Mysuru","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by the Assistant Director, Department of Kannada and Culture, Mysuru.',
    'Concessional rates apply to registered folk, theatre, and cultural institutions.',
    'No food, plastics, or open flames inside the main auditorium.'
  ],
  '{"open":"08:00","close":"22:30","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-mys-townhall-22',
  'mysuru-municipal-town-hall-ashoka-road-mysuru',
  'Mysuru Municipal Town Hall',
  'Heritage 1884 civic town hall managed by Mysuru City Corporation near the Palace',
  'Constructed in 1884 near Mysore Palace and maintained by the Mysuru City Corporation (MCC), the Mysuru Municipal Town Hall is a central public assembly venue seating 750 guests. It regularly hosts civic consultations, cultural recitals, book exhibitions, and community gatherings.',
  1400.00,
  750,
  'Devaraja Mohalla, Mysuru',
  'Ashoka Road, Near Mysore Palace North Gate, Devaraja Mohalla, Mysuru, Karnataka 570001',
  'Mysuru',
  ARRAY[
    '750-Seat Heritage Civic Auditorium',
    'Stage & Public Address Sound System',
    'Exhibition Lobby & Open Forecourt',
    'Artist Green Rooms',
    'Designated Municipal Parking',
    'Wheelchair Accessible Entrance'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Mysuru Municipal Town Hall heritage civic hall near Mysore Palace","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Bookings approved through Mysuru City Corporation subject to civic event priority.',
    'Heritage structure guidelines prohibit nailing, drilling, or adhesive banners.',
    'Quiet hours begin at 10:00 PM per Mysuru City Police regulations.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-mng-townhall-23',
  'mangaluru-town-hall-hampankatta-mangaluru',
  'Mangaluru Town Hall (MCC)',
  'Coastal Karnataka''s iconic 900-seat civic auditorium in Hampankatta, Mangaluru',
  'Managed by the Mangaluru City Corporation (MCC) at Hampankatta, the Mangaluru Town Hall is the cultural heart of Dakshina Kannada. Hosting Yakshagana bayalata, Tulu drama, Konkani and Kannada cultural fests, and civic assemblies, it seats 900 guests with modern air-conditioning and sound facilities.',
  1600.00,
  900,
  'Hampankatta, Mangaluru',
  'Maiden Road, Near Clock Tower, Hampankatta, Mangaluru, Karnataka 575001',
  'Mangaluru',
  ARRAY[
    'Air-Conditioned 900-Seat Civic Auditorium',
    'Proscenium Stage & Theatrical Lighting',
    'Sound System & Microphones',
    'Artist Green Rooms & Backstage Area',
    'On-Site Parking & Wheelchair Accessible Ramps'
  ],
  '[{"url":"https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80","alt":"Mangaluru Town Hall municipal auditorium in Hampankatta","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered by Mangaluru City Corporation; separate tariffs apply for non-commercial cultural shows.',
    'Yakshagana and stage props must be cleared immediately after slot completion.',
    'Zero single-use plastic policy enforced on MCC premises.'
  ],
  '{"open":"07:30","close":"22:30","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-mng-tvramanpai-24',
  'tv-raman-pai-convention-hall-kodialbail-mangaluru',
  'T.V. Raman Pai Convention Hall',
  'Central Kodialbail air-conditioned convention and cultural auditorium in Mangaluru',
  'Located on M.G. Road in Kodialbail, T.V. Raman Pai Convention Hall is one of Mangaluru''s finest indoor auditoriums for community conferences, music concerts, medical symposia, and civic gatherings, accommodating 850 guests with full acoustic treatment and dedicated parking.',
  2400.00,
  850,
  'Kodialbail, Mangaluru',
  'M.G. Road, Navabharath Circle, Kodialbail, Mangaluru, Karnataka 575003',
  'Mangaluru',
  ARRAY[
    'Air-Conditioned 850-Seat Convention Auditorium',
    'Stage, Podium & Acoustic Sound System',
    'Dining & Banquet Foyer Area',
    'Dedicated Multi-Vehicle Parking',
    'Wheelchair Accessible Lift & Entry',
    'Power Backup & Green Rooms'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"T.V. Raman Pai Convention Hall interior in Mangaluru","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Advance booking deposit and event schedule clearance required.',
    'Outside catering must use designated service corridors and dining hall only.',
    'All amplified sound must conclude by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-hbl-sawaigandharva-25',
  'sawai-gandharva-hall-deshpande-nagar-hubballi',
  'Sawai Gandharva Hall',
  'North Karnataka''s celebrated Hindustani music & cultural auditorium in Hubballi',
  'Named after the legendary Kirana gharana maestro Sawai Gandharva and located in Deshpande Nagar, this flagship 800-seat Hubballi auditorium is renowned for Hindustani classical concerts, Kannada theatre festivals, literary meets, and civic functions.',
  1300.00,
  800,
  'Deshpande Nagar, Hubballi',
  'Lamington Road, Deshpande Nagar, Hubballi, Karnataka 580029',
  'Hubballi',
  ARRAY[
    'Air-Conditioned 800-Seat Acoustic Auditorium',
    'Concert Stage & Theatrical Lighting',
    'Sound System & Wireless Microphones',
    'Artist Green Rooms & Foyer',
    'On-Site Parking & Wheelchair Access'
  ],
  '[{"url":"https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80","alt":"Sawai Gandharva Hall concert auditorium in Hubballi","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed under Hubballi-Dharwad cultural & municipal auditorium norms.',
    'No eatables or plastic bottles permitted inside the acoustic seating area.',
    'Slots run in morning and evening blocks with 1-hour setup buffer.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-dwd-srijana-26',
  'srijana-rangamandira-dharwad',
  'Srijana Rangamandira',
  'Dharwad''s literary and cultural theatre hall at Karnataka Vidyavardhaka Sangha',
  'Situated on the historic Karnataka Vidyavardhaka Sangha campus in Dharwad, Srijana Rangamandira is a beloved 450-seat theatre and literary gathering venue hosting book launches, Kannada plays, classical music recitals, and university cultural programmes.',
  900.00,
  450,
  'Line Bazaar, Dharwad',
  'Karnataka Vidyavardhaka Sangha Campus, P.B. Road, Dharwad, Karnataka 580001',
  'Dharwad',
  ARRAY[
    '450-Seat Cultural Auditorium',
    'Performance Stage & Sound System',
    'Exhibition & Book Fair Foyer',
    'Artist Green Rooms',
    'Campus Parking & Wheelchair Access'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"Srijana Rangamandira auditorium in Dharwad","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Priority given to literary, educational, and classical cultural programmes.',
    'Premises must remain clean and alcohol-free.',
    'Evening events conclude by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-bgm-kumargandharva-27',
  'kumar-gandharva-rangamandira-belagavi',
  'Kumar Gandharva Rangamandira',
  'Belagavi''s premier 850-seat municipal cultural and performing arts auditorium',
  'Named after the iconic vocalist Pandit Kumar Gandharva (who hailed from Sulebhavi near Belagavi), this spacious civic auditorium near Civil Hospital Road hosts regional dramas, classical concerts, municipal assemblies, and educational convocations.',
  1400.00,
  850,
  'Civil Hospital Road, Belagavi',
  'Dr. B.R. Ambedkar Road, Near Civil Hospital, Belagavi, Karnataka 590001',
  'Belagavi',
  ARRAY[
    'Air-Conditioned 850-Seat Auditorium',
    'Proscenium Stage & Lighting System',
    'Sound Reinforcement System',
    'Artist Green Rooms & Lobby',
    'Dedicated Parking & Wheelchair Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80","alt":"Kumar Gandharva Rangamandira in Belagavi","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Bookings governed by Belagavi City Corporation & Department of Kannada and Culture norms.',
    'Advance caution deposit required for sound and A/C usage.',
    'No open flames or pyrotechnics inside the hall.'
  ],
  '{"open":"08:00","close":"22:30","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-klb-smpandit-28',
  'dr-sm-pandit-rangamandira-kalaburagi',
  'Dr. S.M. Pandit Rangamandira',
  'Kalyana-Karnataka''s flagship modernized cultural auditorium in Kalaburagi',
  'Named in honor of Padma Shri painter Dr. S.M. Pandit and situated on M.G. Road in Sangameshwar Nagar, this modernized 750-seat auditorium is Kalaburagi''s foremost public venue for theatre festivals, classical music, literary meets, and state celebrations.',
  1200.00,
  750,
  'Sangameshwar Nagar, Kalaburagi',
  'M.G. Road, Public Garden Area, Sangameshwar Nagar, Kalaburagi, Karnataka 585101',
  'Kalaburagi',
  ARRAY[
    'Air-Conditioned 750-Seat Auditorium',
    'Modern Stage Lighting & Sound System',
    'Exhibition Foyer & Art Gallery',
    'Artist Green Rooms',
    'Parking Premises & Wheelchair Ramps'
  ],
  '[{"url":"https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80","alt":"Dr. S.M. Pandit Rangamandira cultural auditorium in Kalaburagi","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered by the Department of Kannada and Culture, Kalaburagi.',
    'Government functions and registered cultural groups receive tariff concessions.',
    'Premises must be vacated cleanly before 10:30 PM.'
  ],
  '{"open":"08:00","close":"22:30","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-smg-kuvempu-29',
  'kuvempu-rangamandira-savlanga-road-shivamogga',
  'Kuvempu Rangamandira',
  'Shivamogga''s premier Malnad cultural auditorium on Savlanga Road',
  'Dedicated to Rashtrakavi Kuvempu in Tank Mohalla on Savlanga Road, Kuvempu Rangamandira is Shivamogga''s central 800-seat public auditorium. It regularly hosts Ninad and Rangayana theatre shows, literary conferences, folk festivals, and civic ceremonies.',
  1100.00,
  800,
  'Tank Mohalla, Shivamogga',
  'Savlanga Road, Tank Mohalla, Shivamogga, Karnataka 577201',
  'Shivamogga',
  ARRAY[
    'Air-Conditioned 800-Seat Auditorium',
    'Proscenium Stage & Theatrical Lighting',
    'Sound System & Microphones',
    'Artist Green Rooms & Foyer',
    'On-Site Parking & Wheelchair Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80","alt":"Kuvempu Rangamandira cultural hall in Shivamogga","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by the Shivamogga District Administration & Kannada and Culture office.',
    'No food, beverages, or single-use plastics inside the main seating hall.',
    'Sound levels must comply with municipal evening guidelines.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-tmk-gubbiveeranna-30',
  'gubbi-veeranna-kalakshetra-tumakuru',
  'Gubbi Veeranna Rangamandira (Kalakshetra)',
  'Tumakuru''s flagship theatre & cultural auditorium on B.H. Road',
  'Named after Kannada theatre pioneer Padma Shri Gubbi Veeranna, this 750-seat civic auditorium on B.H. Road in Tumakuru hosts professional and amateur drama festivals, classical concerts, school annual days, and district civic functions.',
  1000.00,
  750,
  'B.H. Road, Tumakuru',
  'Bangalore-Honnavar Road, Near Town Hall Circle, Tumakuru, Karnataka 572101',
  'Tumakuru',
  ARRAY[
    'Air-Conditioned 750-Seat Auditorium',
    'Proscenium Stage & Stage Lighting',
    'Public Address & Acoustic Sound System',
    'Artist Green Rooms',
    'Parking Lot & Wheelchair Access'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Gubbi Veeranna Rangamandira in Tumakuru","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Bookings processed through the Department of Kannada and Culture, Tumakuru.',
    'Registered cultural and educational trusts qualify for subsidized slot tariffs.',
    'Events must wrap up by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-dvg-bapuji-31',
  'bapuji-auditorium-rangamandira-davanagere',
  'Bapuji Auditorium & District Rangamandira',
  'Davanagere''s central 700-seat cultural and educational convention auditorium',
  'Located in MCC B Block in central Davanagere, Bapuji Auditorium & District Rangamandira serves central Karnataka with a 700-seat air-conditioned hall for drama festivals, academic convocations, community meetings, and cultural celebrations.',
  1100.00,
  700,
  'MCC B Block, Davanagere',
  'MCC B Block, Kuvempu Nagar, Davanagere, Karnataka 577004',
  'Davanagere',
  ARRAY[
    'Air-Conditioned 700-Seat Auditorium',
    'Stage, Lighting & Acoustic Audio System',
    'Artist Green Rooms & Reception Lobby',
    'Dedicated Vehicle Parking',
    'Wheelchair Accessible Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"Bapuji Auditorium and Rangamandira in Davanagere","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Valid ID and event schedule approval required at booking confirmation.',
    'No eatables inside the auditorium seating area.',
    'Standard curfew applies at 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-udp-townhall-32',
  'udupi-town-hall-district-rangamandira-ajjarkad-udupi',
  'Udupi Town Hall & District Rangamandira',
  'Coastal cultural auditorium in Ajjarkad for Yakshagana, music, and civic events',
  'Situated near Mahatma Gandhi District Stadium in Ajjarkad, Udupi Town Hall & District Rangamandira provides a 600-seat public auditorium serving coastal Karnataka''s Yakshagana troupes, Tulu/Kannada cultural fests, and civic assemblies.',
  950.00,
  600,
  'Ajjarkad, Udupi',
  'Ajjarkad Park Road, Near District Stadium, Udupi, Karnataka 576101',
  'Udupi',
  ARRAY[
    'Air-Conditioned 600-Seat Cultural Hall',
    'Raised Performance Stage & Lighting',
    'Sound System & Microphones',
    'Artist Green Rooms (Yakshagana Dressing Area)',
    'Adjacent Ground Parking & Wheelchair Access'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"Udupi Town Hall and District Rangamandira in Ajjarkad","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered by Udupi City Municipal Council & Kannada and Culture department.',
    'No plastic litter permitted around Ajjarkad civic grounds.',
    'Events conclude by 10:00 PM unless special Yakshagana permit is obtained.'
  ],
  '{"open":"07:30","close":"22:30","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-bly-doddanagowda-33',
  'joladarashi-doddanagowda-rangamandira-ballari',
  'Joladarashi Doddanagowda Rangamandira',
  'Ballari''s flagship 750-seat regional theatre and cultural auditorium',
  'Named after renowned Bayalata and theatre stalwart Joladarashi Doddanagowda, this 750-seat public auditorium on Station Road in Ballari is the district''s primary civic venue for folk theatre, classical arts, literary seminars, and public gatherings.',
  1000.00,
  750,
  'Station Road, Ballari',
  'Station Road, Near Royal Circle, Ballari, Karnataka 583101',
  'Ballari',
  ARRAY[
    'Air-Conditioned 750-Seat Auditorium',
    'Proscenium Stage & Theatrical Lighting',
    'Sound System & Podium',
    'Artist Green Rooms',
    'On-Site Parking & Wheelchair Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80","alt":"Joladarashi Doddanagowda Rangamandira in Ballari","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by the Assistant Director, Department of Kannada and Culture, Ballari.',
    'Caution deposit applies for A/C and lighting equipment.',
    'No food or smoking inside the main auditorium.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-vjp-kandagal-34',
  'kandagal-hanumantaraya-rangamandira-vijayapura',
  'Kandagal Hanumantaraya Rangamandira',
  'Vijayapura''s historic 700-seat theatre complex named after the famed playwright',
  'Honoring renowned Kannada dramatist Kandagal Hanumantaraya, this 700-seat public auditorium in central Vijayapura hosts regional drama festivals, Hindustani vocal recitals, heritage symposiums, and municipal events.',
  950.00,
  700,
  'Station Road, Vijayapura',
  'Station Road, Near District Collectorate, Vijayapura, Karnataka 586101',
  'Vijayapura',
  ARRAY[
    'Air-Conditioned 700-Seat Auditorium',
    'Stage & Lighting Equipment',
    'Sound System & Microphones',
    'Artist Green Rooms & Foyer',
    'Parking Premises & Wheelchair Access'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Kandagal Hanumantaraya Rangamandira in Vijayapura","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Booked via the Vijayapura District Kannada and Culture office.',
    'Cultural non-profits eligible for subsidized slot rates.',
    'All programmes end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-hsn-hasanamba-35',
  'hasanamba-kalakshetra-bm-road-hassan',
  'Hasanamba Kalakshetra',
  'Hassan''s premier 800-seat cultural convention auditorium on B.M. Road',
  'Situated centrally in Hassan near B.M. Road, Hasanamba Kalakshetra is an 800-seat civic auditorium and convention hall serving Hoysala-region cultural fests, school annual functions, community ceremonies, and public seminars.',
  1100.00,
  800,
  'B.M. Road, Hassan',
  'Bangalore-Mangalore Road, Near Hemavathi Statue Circle, Hassan, Karnataka 573201',
  'Hassan',
  ARRAY[
    'Air-Conditioned 800-Seat Main Hall',
    'Raised Stage & Sound System',
    'Dining & Catering Annex',
    'On-Site Parking & Wheelchair Entry',
    'Artist Green Rooms'
  ],
  '[{"url":"https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80","alt":"Hasanamba Kalakshetra auditorium in Hassan","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered under Hassan district civic & cultural venue guidelines.',
    'Catering operations restricted to the designated dining hall.',
    'Amplified music ends at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-mnd-nalwadi-36',
  'nalwadi-krishnaraja-wadiyar-kalamandira-mandya',
  'Nalwadi Krishnaraja Wadiyar Kalamandira',
  'Mandya''s 700-seat civic cultural hall honoring the visionary Mysore Maharaja',
  'Located on M.C. Road in Mandya and named after Nalwadi Krishnaraja Wadiyar, this 700-seat public Kalamandira is the Sugar City''s hub for folk performances, Suggi-Huggi cultural festivals, educational meets, and civic functions.',
  900.00,
  700,
  'M.C. Road, Mandya',
  'Mysore-Bangalore Highway (M.C. Road), Near District Court, Mandya, Karnataka 571401',
  'Mandya',
  ARRAY[
    'Air-Conditioned 700-Seat Auditorium',
    'Stage, Lighting & Sound System',
    'Exhibition & Foyer Lobby',
    'Artist Green Rooms',
    'Parking & Wheelchair Accessible Ramps'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"Nalwadi Krishnaraja Wadiyar Kalamandira in Mandya","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by the Department of Kannada and Culture, Mandya.',
    'Zero single-use plastic policy enforced across the venue.',
    'Evening slots conclude by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-bdr-rangamandira-37',
  'district-rangamandira-bidar',
  'District Rangamandira, Bidar',
  'Bidar''s 600-seat Kalyana-Karnataka public theatre and civic convention hall',
  'Located near the District Administrative Complex in Bidar, the District Rangamandira provides a 600-seat indoor auditorium for Bidri heritage exhibitions, Janapada folk festivals, drama performances, and civic conferences.',
  850.00,
  600,
  'Udgir Road, Bidar',
  'Udgir Road, Near District Stadium, Bidar, Karnataka 585401',
  'Bidar',
  ARRAY[
    'Air-Conditioned 600-Seat Cultural Auditorium',
    'Stage & Audio-Visual System',
    'Artist Green Rooms',
    'On-Site Parking Space',
    'Wheelchair Accessible Ground Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"District Rangamandira auditorium in Bidar","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Bookings governed by the Bidar District Kannada and Culture office.',
    'Prior approval required for commercial or ticketed shows.',
    'Premises cleared by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-rcr-jambaladinni-38',
  'pandit-siddarama-jambaladinni-rangamandira-raichur',
  'Pandit Siddarama Jambaladinni Rangamandira',
  'Raichur''s primary 700-seat music and theatre auditorium on Station Road',
  'Named after acclaimed Hindustani vocalist Pandit Siddarama Jambaladinni and situated near Nagara Udyanavana on Station Road, this 700-seat auditorium hosts classical concerts, regional theatre, literary events, and district assemblies in Raichur.',
  900.00,
  700,
  'Station Road, Raichur',
  'Station Road, Near Nagara Udyanavana, Raichur, Karnataka 584101',
  'Raichur',
  ARRAY[
    'Air-Conditioned 700-Seat Auditorium',
    'Stage Lighting & Acoustic Sound System',
    'Artist Green Rooms & Foyer',
    'Adjacent District Library & Parking',
    'Wheelchair Accessible Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80","alt":"Pandit Siddarama Jambaladinni Rangamandira in Raichur","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered by the Assistant Director of Kannada and Culture, Raichur.',
    'No outside food or beverages inside the auditorium.',
    'Events must conclude by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-cta-tarasu-39',
  'tarasu-rangamandira-chitradurga',
  'Ta.Ra.Su. Rangamandira',
  'Chitradurga''s 650-seat cultural auditorium honoring novelist T.R. Subba Rao',
  'Named after celebrated Kannada writer T.R. Subba Rao (Ta.Ra.Su.), this 650-seat Rangamandira in Chitradurga serves as the district''s cultural headquarters, hosting theatre productions, historical symposiums, and community functions near Chitradurga Fort.',
  850.00,
  650,
  'B.D. Road, Chitradurga',
  'Bangalore-Dharwad Road, Near DC Office Circle, Chitradurga, Karnataka 577501',
  'Chitradurga',
  ARRAY[
    'Air-Conditioned 650-Seat Auditorium',
    'Proscenium Stage & Sound System',
    'Artist Green Rooms',
    'On-Site Parking',
    'Wheelchair Accessible Entrance'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Ta.Ra.Su. Rangamandira in Chitradurga","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by the Department of Kannada and Culture, Chitradurga.',
    'Subsidized tariffs available for local arts and educational societies.',
    'Evening curfew at 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-ckm-kuvempu-40',
  'kuvempu-kalamandira-adarsha-nagara-chikkamagaluru',
  'Kuvempu Kalamandira, Chikkamagaluru',
  'Malnad''s 600-seat community and cultural auditorium in Adarsha Nagara',
  'Located behind the KSRTC Bus Stand in Adarsha Nagara, Kuvempu Kalamandira has served Chikkamagaluru since the early 1990s as a lively 600-seat public auditorium for Malnad folk arts, school annual days, community functions, and civic conferences.',
  850.00,
  600,
  'Adarsha Nagara, Chikkamagaluru',
  'Adarsha Nagara, Behind KSRTC Bus Stand, Chikkamagaluru, Karnataka 577101',
  'Chikkamagaluru',
  ARRAY[
    '600-Seat Cultural Auditorium',
    'Raised Stage & Sound Reinforcement',
    'Artist Green Rooms & Foyer',
    'Parking & Wheelchair Access',
    'Power Backup'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1200&q=80","alt":"Kuvempu Kalamandira in Chikkamagaluru","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Bookings coordinated with the Chikkamagaluru District Administration.',
    'Single-use plastics prohibited on Malnad green campus.',
    'Events conclude by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-ukd-karwar-41',
  'zilla-rangamandira-karwar-uttara-kannada',
  'Zilla Rangamandira, Karwar',
  'Uttara Kannada''s coastal 550-seat cultural auditorium near Rabindranath Tagore Beach',
  'Situated near the scenic Karwar coastal promenade and District Administrative offices, Zilla Rangamandira hosts Konkani and Kannada plays, Yakshagana recitals, Karavali Utsav programmes, and civic seminars for Uttara Kannada district.',
  800.00,
  550,
  'Tagore Beach Road, Karwar',
  'Near Rabindranath Tagore Beach, Kajubag, Karwar, Uttara Kannada, Karnataka 581301',
  'Karwar',
  ARRAY[
    '550-Seat Coastal Auditorium',
    'Proscenium Stage & Sound System',
    'Artist Green Rooms',
    'On-Site Parking',
    'Wheelchair Accessible Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"Zilla Rangamandira in Karwar Uttara Kannada","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Operated by the Uttara Kannada District Kannada and Culture department.',
    'Zero coastal plastic litter policy.',
    'All programmes end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-kdg-kaveri-42',
  'kaveri-kalamandira-madikeri-kodagu',
  'Kaveri Kalamandira, Madikeri',
  'Kodagu''s 500-seat hilltop cultural hall and community assembly venue',
  'Located in Madikeri, Kaveri Kalamandira is Kodagu district''s primary public auditorium for Kodava cultural celebrations, harvest festivals, community meetings, and performing arts showcases.',
  800.00,
  500,
  'College Road, Madikeri',
  'College Road, Near Stuart Hill, Madikeri, Kodagu, Karnataka 571201',
  'Madikeri',
  ARRAY[
    '500-Seat Community Auditorium',
    'Stage & Public Address System',
    'Dining Annex & Kitchen Access',
    'On-Site Parking',
    'Wheelchair Accessible Ground Floor'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"Kaveri Kalamandira community hall in Madikeri Kodagu","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Kodagu District civic cultural committee.',
    'Eco-friendly waste disposal mandatory.',
    'Amplified sound ends by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-bgk-kalabhavana-43',
  'kalabhavana-district-auditorium-navanagar-bagalkot',
  'Kalabhavana District Auditorium, Bagalkot',
  'Navanagar''s 650-seat civic auditorium serving Bagalkot heritage district',
  'Situated in the planned township of Navanagar in Bagalkot, Kalabhavana District Auditorium hosts Chalukya heritage seminars, folk arts, educational conventions, and municipal ceremonies for Bagalkot district.',
  850.00,
  650,
  'Navanagar, Bagalkot',
  'Sector 24, Navanagar, Bagalkot, Karnataka 587103',
  'Bagalkot',
  ARRAY[
    'Air-Conditioned 650-Seat Auditorium',
    'Stage, Lighting & Sound System',
    'Artist Green Rooms',
    'Spacious Sector Parking',
    'Wheelchair Accessible Ramps'
  ],
  '[{"url":"https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80","alt":"Kalabhavana District Auditorium in Navanagar Bagalkot","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Bookings approved through Bagalkot Town Development Authority / District Administration.',
    'No outside food inside the auditorium.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-gdg-puttaraj-44',
  'pandit-puttaraj-gawai-kala-bhavan-gadag',
  'Pandit Puttaraj Gawai Kala Bhavan',
  'Gadag''s 600-seat cultural and music auditorium honoring the revered maestro',
  'Dedicated to Padma Bhushan Pandit Puttaraj Gawai of Veereshwara Punyashrama, this 600-seat cultural hall in Gadag hosts Hindustani classical music concerts, drama productions, literary meets, and civic gatherings.',
  800.00,
  600,
  'Station Road, Gadag',
  'Station Road, Near Mahatma Gandhi Circle, Gadag, Karnataka 582101',
  'Gadag',
  ARRAY[
    '600-Seat Acoustic Cultural Hall',
    'Stage & Sound Reinforcement System',
    'Artist Green Rooms',
    'On-Site Parking',
    'Wheelchair Accessible Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80","alt":"Pandit Puttaraj Gawai Kala Bhavan in Gadag","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered under Gadag district cultural hall guidelines.',
    'Strictly vegetarian and alcohol-free campus.',
    'Quiet hours begin at 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-hvr-gurubhavan-45',
  'district-guru-bhavan-rangamandira-haveri',
  'District Guru Bhavan & Rangamandira, Haveri',
  'Haveri''s 500-seat civic hall for literary conferences, folk arts, and community events',
  'Centrally located along P.B. Road in Haveri, District Guru Bhavan & Rangamandira provides a 500-seat indoor auditorium supporting Kannada literary meets, folk festivals, teachers'' conventions, and community gatherings.',
  700.00,
  500,
  'P.B. Road, Haveri',
  'Poona-Bangalore Road, Near District Administrative Bhavan, Haveri, Karnataka 581110',
  'Haveri',
  ARRAY[
    '500-Seat Multi-Purpose Auditorium',
    'Raised Stage & PA Sound System',
    'Dining & Refreshment Area',
    'On-Site Parking',
    'Wheelchair Accessible Ground Floor'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"District Guru Bhavan and Rangamandira in Haveri","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Booked through Haveri district civic facility desk.',
    'Premises must be restored clean at handover.',
    'All events conclude by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-kpl-sahityabhavan-46',
  'sahitya-bhavan-district-rangamandira-koppal',
  'Sahitya Bhavan & District Rangamandira, Koppal',
  'Koppal''s 500-seat literary and cultural auditorium on Hospet Road',
  'Serving Koppal district near Hospet Road, Sahitya Bhavan & District Rangamandira offers a 500-seat civic venue for Kannada Sahitya Parishat seminars, heritage conferences, school functions, and community celebrations.',
  700.00,
  500,
  'Hospet Road, Koppal',
  'Hospet Road, Near Jawahar Circle, Koppal, Karnataka 583231',
  'Koppal',
  ARRAY[
    '500-Seat Cultural & Literary Hall',
    'Stage & Sound System',
    'Exhibition Lobby',
    'Parking Premises',
    'Wheelchair Accessible Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"Sahitya Bhavan and District Rangamandira in Koppal","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Priority given to literary, educational, and public welfare programmes.',
    'No open flames or plastic banners permitted.',
    'Events conclude by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-klr-chennaiah-47',
  't-chennaiah-rangamandira-kolar',
  'T. Chennaiah Rangamandira',
  'Kolar''s historic 600-seat municipal auditorium honoring freedom fighter T. Chennaiah',
  'Located near Gulpet and Bangarpet Road in central Kolar and named after Constituent Assembly member and Gandhian leader T. Chennaiah, this 600-seat Rangamandira hosts regional theatre, district cultural festivals, and public meetings.',
  800.00,
  600,
  'Gulpet, Kolar',
  'Bangarpet Road, Near Old Bus Stand, Gulpet, Kolar, Karnataka 563101',
  'Kolar',
  ARRAY[
    '600-Seat Municipal Auditorium',
    'Proscenium Stage & Sound System',
    'Artist Green Rooms',
    'Central Parking Space',
    'Wheelchair Accessible Ground Access'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"T. Chennaiah Rangamandira in Kolar","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by the Kolar District Kannada and Culture office.',
    'Valid ID and event summary required during slot confirmation.',
    'Curfew at 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-cbp-ambedkar-48',
  'dr-br-ambedkar-bhavan-chikkaballapur',
  'Dr. B.R. Ambedkar Bhavan, Chikkaballapur',
  'Chikkaballapur''s 550-seat district convention hall and community centre',
  'Located along B.B. Road near the District Administrative Complex in Chikkaballapur, Dr. B.R. Ambedkar Bhavan serves civic conventions, youth workshops, cultural celebrations, and community gatherings with a 550-seat hall and dining area.',
  750.00,
  550,
  'B.B. Road, Chikkaballapur',
  'Bangalore-Bellary Road, Near District Administrative Complex, Chikkaballapur, Karnataka 562101',
  'Chikkaballapur',
  ARRAY[
    '550-Seat Convention Hall',
    'Stage & Public Address System',
    'Catering & Dining Hall',
    'On-Site Parking',
    'Wheelchair Accessible Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"Dr. B.R. Ambedkar Bhavan in Chikkaballapur","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered under Chikkaballapur District civic guidelines.',
    'No single-use plastic plates or cups permitted.',
    'Evening curfew at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-rmn-ambedkar-49',
  'dr-br-ambedkar-bhavan-ramanagara',
  'Dr. B.R. Ambedkar Bhavan, Ramanagara',
  'Silk City Ramanagara''s 550-seat public convention and community auditorium',
  'Positioned along B.M. Road in Ramanagara, Dr. B.R. Ambedkar Bhavan accommodates 550 guests for district public meetings, silk weavers'' cooperative assemblies, cultural programmes, and family celebrations.',
  750.00,
  550,
  'B.M. Road, Ramanagara',
  'Bangalore-Mysore Highway (B.M. Road), Ijoor, Ramanagara, Karnataka 562159',
  'Ramanagara',
  ARRAY[
    '550-Seat Community Hall',
    'Raised Stage & Sound System',
    'Dining & Kitchen Prep Area',
    'Parking & Wheelchair Entry',
    'Power Backup'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"Dr. B.R. Ambedkar Bhavan in Ramanagara","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Bookings governed by Ramanagara district civic hall policy.',
    'External caterers must manage waste separation on-site.',
    'Amplified music ceases at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-ydg-rangamandira-50',
  'district-rangamandira-yadgir',
  'District Rangamandira, Yadgir',
  'Yadgir''s 500-seat public cultural auditorium and civic meeting venue',
  'Serving Yadgir district near Chittapur Road, the District Rangamandira provides a 500-seat indoor auditorium for Kalyana-Karnataka folk traditions, educational seminars, and municipal community events.',
  700.00,
  500,
  'Chittapur Road, Yadgir',
  'Chittapur Road, Near Mini Vidhana Soudha, Yadgir, Karnataka 585202',
  'Yadgir',
  ARRAY[
    '500-Seat Public Auditorium',
    'Stage & Public Address System',
    'Artist Green Rooms',
    'On-Site Parking',
    'Wheelchair Accessible Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1200&q=80","alt":"District Rangamandira in Yadgir","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered by Yadgir District Kannada and Culture office.',
    'No eatables inside auditorium seating.',
    'Events conclude by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-cmr-townhall-51',
  'district-rangamandira-town-hall-chamarajanagar',
  'District Rangamandira & Town Hall, Chamarajanagar',
  'Southern Karnataka''s 550-seat cultural auditorium for folk arts and civic assemblies',
  'Located near B.R. Hills Road in Chamarajanagar, this 550-seat municipal Rangamandira & Town Hall hosts Kamsale and Gorava folk arts, Janapada festivals, district workshops, and community functions.',
  750.00,
  550,
  'B.R. Hills Road, Chamarajanagar',
  'B.R. Hills Road, Near District Administrative Bhavan, Chamarajanagar, Karnataka 571313',
  'Chamarajanagar',
  ARRAY[
    '550-Seat Cultural Hall',
    'Stage & Sound System',
    'Artist Green Rooms',
    'On-Site Parking',
    'Wheelchair Accessible Entrance'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"District Rangamandira and Town Hall in Chamarajanagar","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Bookings governed by Chamarajanagar City Municipal Council & cultural office.',
    'Strict plastic-free premises.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-vjn-hosapete-52',
  'hosapete-municipal-town-hall-vijayanagara',
  'Hosapete Municipal Town Hall (Vijayanagara)',
  'Vijayanagara district''s 600-seat civic hall near the Hampi heritage corridor',
  'Managed by the Hosapete City Municipal Council in Vijayanagara district, Hosapete Municipal Town Hall seats 600 guests and serves as a central gathering venue for Hampi Utsav cultural briefings, public assemblies, seminars, and community functions.',
  850.00,
  600,
  'Station Road, Hosapete',
  'Station Road, Near Gandhi Chowk, Hosapete, Vijayanagara, Karnataka 583201',
  'Hosapete',
  ARRAY[
    '600-Seat Municipal Town Hall',
    'Raised Stage & Sound System',
    'Dining & Foyer Space',
    'On-Site Parking',
    'Wheelchair Accessible Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"Hosapete Municipal Town Hall in Vijayanagara district","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered by Hosapete City Municipal Council.',
    'Government and heritage cultural events receive scheduling priority.',
    'Curfew applies at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-mys-ganabharathi-53',
  'ganabharathi-veene-seshanna-bhavana-mysuru',
  'Ganabharathi (Veene Seshanna Bhavana)',
  'Kuvempunagar''s celebrated classical music & dance auditorium in Mysuru',
  'Operated by the Ganabharathi cultural trust in Kuvempunagar, Veene Seshanna Bhavana is a warm 450-seat concert auditorium dedicated to Carnatic music, Hindustani recitals, and classical dance performances in Mysuru.',
  1100.00,
  450,
  'Kuvempunagar, Mysuru',
  'Adichunchanagiri Road, Kuvempunagar, Mysuru, Karnataka 570023',
  'Mysuru',
  ARRAY[
    'Air-Conditioned 450-Seat Concert Hall',
    'Acoustic Sound System & Stage Lighting',
    'Artist Green Rooms',
    'On-Site Parking & Wheelchair Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80","alt":"Ganabharathi Veene Seshanna Bhavana in Mysuru","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Alcohol-free and vegetarian campus.',
    'Evening concerts conclude by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-mng-donbosco-54',
  'don-bosco-hall-balmatta-mangaluru',
  'Don Bosco Hall',
  'Historic Balmatta community hall and theatrical stage in Mangaluru',
  'Located centrally in Balmatta near Falnir, Don Bosco Hall is a long-standing 650-seat multi-purpose auditorium closely linked with Mangaluru''s Konkani, Tulu, and Kannada theatre and community gatherings.',
  1300.00,
  650,
  'Balmatta, Mangaluru',
  'Balmatta Road, Falnir, Mangaluru, Dakshina Kannada, Karnataka 575001',
  'Mangaluru',
  ARRAY[
    '650-Seat Main Auditorium',
    'Proscenium Stage & Sound System',
    'Catering & Dining Annex',
    'On-Site Parking & Wheelchair Access'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"Don Bosco Hall in Balmatta Mangaluru","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Advance booking deposit required.',
    'Events must conclude by 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-hbl-glasshouse-55',
  'indira-gandhi-glass-house-pavilion-hubballi',
  'Indira Gandhi Glass House Pavilion (HDMC)',
  'Hubballi-Dharwad Municipal Corporation''s central garden pavilion & exhibition hall',
  'Situated inside Mahatma Gandhi Park in central Hubballi and managed by the Hubballi-Dharwad Municipal Corporation (HDMC), this 550-seat pavilion hosts flower shows, craft expos, and community conventions.',
  1000.00,
  550,
  'Mahatma Gandhi Park, Hubballi',
  'Station Road, Mahatma Gandhi Park, Deshpande Nagar, Hubballi, Karnataka 580020',
  'Hubballi',
  ARRAY[
    '550-Seat Glass Pavilion Hall',
    'Landscaped Exhibition Lawn',
    'Sound System & Stage Setup',
    'Municipal Parking & Wheelchair Access'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1200&q=80","alt":"Indira Gandhi Glass House Pavilion in Hubballi","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Allotted by Hubballi-Dharwad Municipal Corporation.',
    'Single-use plastics prohibited in park grounds.'
  ],
  '{"open":"08:00","close":"21:30","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-dwd-kalabhavan-56',
  'dr-mallikarjun-mansur-kalabhavan-dharwad',
  'Dr. Mallikarjun Mansur Kalabhavan',
  'Landmark cultural auditorium near Jubilee Circle in Dharwad',
  'Honoring Hindustani classical maestro Padma Vibhushan Dr. Mallikarjun Mansur near Jubilee Circle, this 650-seat Dharwad auditorium is a premier venue for music festivals, theatre, and civic functions.',
  1100.00,
  650,
  'Jubilee Circle, Dharwad',
  'Near Jubilee Circle, College Road, Dharwad, Karnataka 580001',
  'Dharwad',
  ARRAY[
    'Air-Conditioned 650-Seat Auditorium',
    'Concert Stage & Theatrical Lighting',
    'Artist Green Rooms',
    'On-Site Parking & Wheelchair Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80","alt":"Dr. Mallikarjun Mansur Kalabhavan in Dharwad","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Dharwad cultural & municipal trust.',
    'No outside food inside auditorium seating.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-blrr-devanahalli-57',
  'devanahalli-municipal-community-hall-bengaluru-rural',
  'Devanahalli Municipal Community Hall',
  'Accessible civic gathering hall near Devanahalli Fort in Bengaluru Rural',
  'Operated by the Devanahalli Town Municipal Council, this 350-seat community hall serves residents and civic groups across Devanahalli taluk for public assemblies, workshops, and family functions.',
  550.00,
  350,
  'Devanahalli, Bengaluru Rural',
  'B.B. Road, Near Town Municipal Office, Devanahalli, Bengaluru Rural, Karnataka 562110',
  'Bengaluru Rural',
  ARRAY[
    '350-Seat Community Hall',
    'Dining & Kitchen Area',
    'Public Address Sound System',
    'On-Site Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"Devanahalli Municipal Community Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Devanahalli Town Municipal Council.',
    'Curfew applies at 10:00 PM.'
  ],
  '{"open":"07:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-blrr-nelamangala-58',
  'nelamangala-town-samudaya-bhavan-bengaluru-rural',
  'Nelamangala Town Samudaya Bhavan',
  'Multi-purpose Samudaya Bhavan on NH-48 in Nelamangala, Bengaluru Rural',
  'A spacious 450-seat municipal Samudaya Bhavan in Nelamangala offering affordable rental tariffs for weddings, cooperative meetings, and community welfare events.',
  600.00,
  450,
  'Nelamangala, Bengaluru Rural',
  'B.H. Road, Near Taluk Office, Nelamangala, Bengaluru Rural, Karnataka 562123',
  'Bengaluru Rural',
  ARRAY[
    '450-Seat Main Hall',
    'Dining Hall & Prep Kitchen',
    'Wheelchair Accessible Ground Entry',
    'Parking Premises'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Nelamangala Town Samudaya Bhavan","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Valid ID proof required.',
    'Premises must be restored clean at handover.'
  ],
  '{"open":"07:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-bgm-townhall-59',
  'belagavi-city-corporation-town-hall-belagavi',
  'Belagavi City Corporation Town Hall',
  'Central municipal town hall operated by Belagavi City Corporation',
  'Centrally located near Camp and Subhash Nagar in Belagavi, the City Corporation Town Hall seats 600 guests for civic hearings, cultural gatherings, and public exhibitions.',
  1100.00,
  600,
  'Subhash Nagar, Belagavi',
  'Club Road, Near Corporation Office, Belagavi, Karnataka 590001',
  'Belagavi',
  ARRAY[
    '600-Seat Municipal Hall',
    'Raised Stage & Sound System',
    'Exhibition Foyer',
    'Parking & Wheelchair Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Belagavi City Corporation Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Approved via Belagavi City Corporation.',
    'No plastic banners permitted.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-bgm-bkpatil-60',
  'sardar-bk-patil-rangamandira-belagavi',
  'Sardar B.K. Patil Rangamandira',
  'Popular regional theatre and community auditorium in Tilakwadi, Belagavi',
  'Located in Tilakwadi, Belagavi, Sardar B.K. Patil Rangamandira provides a 550-seat indoor auditorium hosting Kannada and Marathi stage plays, school annual days, and community assemblies.',
  950.00,
  550,
  'Tilakwadi, Belagavi',
  'Congress Road, Tilakwadi, Belagavi, Karnataka 590006',
  'Belagavi',
  ARRAY[
    '550-Seat Auditorium',
    'Stage Lighting & PA System',
    'Artist Green Rooms',
    'On-Site Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"Sardar B.K. Patil Rangamandira in Belagavi","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Advance slot booking required.',
    'Events conclude by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-klb-townhall-61',
  'municipal-town-hall-super-market-kalaburagi',
  'Municipal Town Hall, Kalaburagi',
  'Kalaburagi City Corporation civic assembly and community hall',
  'Administered by the Kalaburagi City Corporation near Super Market Circle, this 550-seat municipal hall hosts public consultations, NGO conventions, and community ceremonies.',
  850.00,
  550,
  'Super Market, Kalaburagi',
  'Station Main Road, Near Super Market, Kalaburagi, Karnataka 585101',
  'Kalaburagi',
  ARRAY[
    '550-Seat Civic Hall',
    'Stage & Microphones',
    'Wheelchair Accessible Ground Floor',
    'Municipal Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Municipal Town Hall in Kalaburagi","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Governed by Kalaburagi City Corporation tariffs.',
    'Quiet hours start at 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-klb-saranagouda-62',
  'saranagouda-patil-rangamandira-kalaburagi',
  'Saranagouda Patil Rangamandira',
  'Cultural auditorium in Kalaburagi for state theatre festivals and literary meets',
  'Known across Kalyana-Karnataka for hosting drama festivals, classical concerts, and literary meets, Saranagouda Patil Rangamandira offers a 500-seat stage auditorium in central Kalaburagi.',
  900.00,
  500,
  'Sedam Road, Kalaburagi',
  'Sedam Road, Near Gulbarga University Area, Kalaburagi, Karnataka 585105',
  'Kalaburagi',
  ARRAY[
    '500-Seat Theatre Hall',
    'Stage Lighting & Sound System',
    'Artist Green Rooms',
    'Campus Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1200&q=80","alt":"Saranagouda Patil Rangamandira in Kalaburagi","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'No eatables inside the auditorium.',
    'Cultural groups eligible for discounted slots.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-smg-gopalagowda-63',
  'shanthaveri-gopala-gowda-auditorium-shivamogga',
  'Shanthaveri Gopala Gowda Auditorium',
  'Multi-purpose civic auditorium in Shivamogga for conventions and seminars',
  'Named after noted socialist leader Shanthaveri Gopala Gowda, this 500-seat Shivamogga auditorium serves public seminars, agricultural conventions, and community functions.',
  850.00,
  500,
  'B.H. Road, Shivamogga',
  'B.H. Road, Near Science Field, Shivamogga, Karnataka 577201',
  'Shivamogga',
  ARRAY[
    '500-Seat Auditorium',
    'Stage & Sound System',
    'Dining Annex',
    'On-Site Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"Shanthaveri Gopala Gowda Auditorium in Shivamogga","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed under Shivamogga district public hall norms.',
    'Events conclude by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-smg-sagar-64',
  'sree-kagodu-thimmappa-rangamandira-sagar-shivamogga',
  'Sree Kagodu Thimmappa Rangamandira, Sagar',
  'Malnad regional Rangamandira in Sagar, Shivamogga district',
  'Located in Sagar town in Shivamogga district, Sree Kagodu Thimmappa Rangamandira is an active 450-seat regional cultural theatre hosting Ninasam-inspired plays, Yakshagana, and civic meets.',
  700.00,
  450,
  'Sagar, Shivamogga',
  'J.C. Road, Near Taluk Office, Sagar, Shivamogga, Karnataka 577401',
  'Shivamogga',
  ARRAY[
    '450-Seat Cultural Auditorium',
    'Stage Lighting & Sound',
    'Artist Green Rooms',
    'Parking Premises'
  ],
  '[{"url":"https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80","alt":"Sree Kagodu Thimmappa Rangamandira in Sagar Shivamogga","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'No single-use plastics allowed.',
    'Curfew at 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-tmk-townhall-65',
  'tumakuru-municipal-town-hall-tumakuru',
  'Tumakuru Municipal Town Hall',
  'Central Tumakuru City Corporation civic assembly hall at Town Hall Circle',
  'Situated at the heart of Tumakuru near Town Hall Circle, this 550-seat municipal hall accommodates civic meetings, educational exhibitions, and community events.',
  850.00,
  550,
  'Town Hall Circle, Tumakuru',
  'M.G. Road, Town Hall Circle, Tumakuru, Karnataka 572101',
  'Tumakuru',
  ARRAY[
    '550-Seat Municipal Hall',
    'Raised Stage & PA System',
    'Wheelchair Accessible Ground Entry',
    'Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Tumakuru Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Allotted by Tumakuru City Corporation.',
    'Amplified music ends by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-tmk-ambedkar-66',
  'dr-br-ambedkar-bhavan-tumakuru',
  'Dr. B.R. Ambedkar Bhavan, Tumakuru',
  'District convention center and Samudaya Bhavan in Tumakuru',
  'Serving Tumakuru district residents near Siddaganga Extension, Dr. B.R. Ambedkar Bhavan offers a 600-seat hall with dining annex for social gatherings, seminars, and cultural celebrations.',
  800.00,
  600,
  'Siddaganga Extension, Tumakuru',
  'B.H. Road, Siddaganga Extension, Tumakuru, Karnataka 572102',
  'Tumakuru',
  ARRAY[
    '600-Seat Convention Hall',
    'Dining & Catering Area',
    'Sound System',
    'On-Site Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"Dr. B.R. Ambedkar Bhavan in Tumakuru","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered under district social welfare hall guidelines.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-dvg-townhall-67',
  'davanagere-municipal-town-hall-davanagere',
  'Davanagere Municipal Town Hall',
  'Davanagere City Corporation central public hall near PB Road',
  'Operated by the Davanagere City Corporation near P.B. Road, this 550-seat town hall hosts civic sessions, trade fairs, and neighborhood functions.',
  850.00,
  550,
  'P.B. Road, Davanagere',
  'Poona-Bangalore Road, Near Clock Tower, Davanagere, Karnataka 577001',
  'Davanagere',
  ARRAY[
    '550-Seat Municipal Hall',
    'Stage & Sound System',
    'Parking Area',
    'Wheelchair Accessible Access'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Davanagere Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Bookings via Davanagere City Corporation.',
    'Quiet hours begin at 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-dvg-kuvempubhavan-68',
  'kuvempu-kannada-bhavan-davanagere',
  'Kuvempu Kannada Bhavan, Davanagere',
  'Literary & cultural community auditorium in Vidyanagar, Davanagere',
  'Located in Vidyanagar, Davanagere, Kuvempu Kannada Bhavan seats 400 guests for Kannada Sahitya Parishat conventions, book releases, and cultural talks.',
  700.00,
  400,
  'Vidyanagar, Davanagere',
  'Vidyanagar Main Road, Davanagere, Karnataka 577005',
  'Davanagere',
  ARRAY[
    '400-Seat Literary Hall',
    'Stage & Microphones',
    'Exhibition Foyer',
    'Street & Campus Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1200&q=80","alt":"Kuvempu Kannada Bhavan in Davanagere","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Priority for literary and educational programmes.',
    'Alcohol-free premises.'
  ],
  '{"open":"08:00","close":"21:30","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-udp-ravindramantapa-69',
  'mgm-ravindra-mantapa-kunjibettu-udupi',
  'MGM Ravindra Mantapa, Udupi',
  'Cultural auditorium in Kunjibettu hosting Yakshagana, music, and seminars',
  'Situated on the MGM College cultural campus in Kunjibettu, Udupi, Ravindra Mantapa is a celebrated 500-seat hall for Yakshagana research programmes, classical concerts, and civic symposia.',
  900.00,
  500,
  'Kunjibettu, Udupi',
  'Udupi-Manipal Road, Kunjibettu, Udupi, Karnataka 576102',
  'Udupi',
  ARRAY[
    '500-Seat Cultural Auditorium',
    'Proscenium Stage & Sound System',
    'Artist Green Rooms',
    'Campus Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80","alt":"MGM Ravindra Mantapa in Udupi","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Educational and cultural programmes prioritized.',
    'No food inside seating area.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-udp-kundapura-70',
  'kundapura-municipal-town-hall-udupi',
  'Kundapura Municipal Town Hall',
  'Coastal civic & community hall serving Kundapura taluk in Udupi district',
  'Managed by the Kundapura Town Municipal Council, this 450-seat hall serves northern Udupi district for community ceremonies, Yakshagana shows, and public meetings.',
  700.00,
  450,
  'Kundapura, Udupi',
  'Main Road, Near Shastri Circle, Kundapura, Udupi, Karnataka 576201',
  'Udupi',
  ARRAY[
    '450-Seat Municipal Hall',
    'Stage & PA Audio',
    'Dining Annex',
    'On-Site Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"Kundapura Municipal Town Hall in Udupi district","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered by Kundapura Town Municipal Council.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-bly-townhall-71',
  'ballari-municipal-town-hall-ballari',
  'Ballari Municipal Town Hall',
  'Ballari City Corporation civic hall near Gadagi Chennappa Circle',
  'A central 500-seat municipal hall maintained by the Ballari City Corporation for public meetings, educational exhibitions, and community ceremonies.',
  800.00,
  500,
  'Gadagi Chennappa Circle, Ballari',
  'Bangalore Road, Near Gadagi Chennappa Circle, Ballari, Karnataka 583101',
  'Ballari',
  ARRAY[
    '500-Seat Municipal Hall',
    'Raised Stage & Sound System',
    'Wheelchair Accessible Ground Access',
    'Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Ballari Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Ballari City Corporation.',
    'Quiet hours at 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-bly-devarajurs-72',
  'd-devaraj-urs-bhavan-ballari',
  'D. Devaraj Urs Bhavan, Ballari',
  'District community convention bhavan near Joladarashi Rangamandira, Ballari',
  'Located in central Ballari, D. Devaraj Urs Bhavan provides a 450-seat indoor community hall and dining facility for public welfare conventions, workshops, and family functions.',
  750.00,
  450,
  'Cantonment, Ballari',
  'Station Road, Cantonment Area, Ballari, Karnataka 583104',
  'Ballari',
  ARRAY[
    '450-Seat Convention Hall',
    'Dining & Kitchen Annex',
    'Sound System',
    'Parking Premises'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"D. Devaraj Urs Bhavan in Ballari","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered by Ballari district backward classes welfare desk.',
    'Curfew at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-vjp-townhall-73',
  'vijayapura-municipal-town-hall-vijayapura',
  'Vijayapura Municipal Town Hall',
  'Central civic town hall near Gandhi Chowk in Vijayapura',
  'Administered by the Vijayapura City Corporation near Gandhi Chowk, this 500-seat hall hosts civic consultations, heritage seminars, and community functions.',
  800.00,
  500,
  'Gandhi Chowk, Vijayapura',
  'M.G. Road, Near Gandhi Chowk, Vijayapura, Karnataka 586101',
  'Vijayapura',
  ARRAY[
    '500-Seat Municipal Hall',
    'Stage & Microphones',
    'Wheelchair Entry',
    'Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Vijayapura Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Vijayapura City Corporation.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-vjp-ambedkar-74',
  'dr-br-ambedkar-bhavan-vijayapura',
  'Dr. B.R. Ambedkar Bhavan, Vijayapura',
  'District public convention hall on Bagalkot Road, Vijayapura',
  'Located along Bagalkot Road in Vijayapura, Dr. B.R. Ambedkar Bhavan seats 550 guests with catering space for public conferences, cultural programmes, and community celebrations.',
  750.00,
  550,
  'Bagalkot Road, Vijayapura',
  'Bagalkot Road, Near District Stadium, Vijayapura, Karnataka 586101',
  'Vijayapura',
  ARRAY[
    '550-Seat Convention Hall',
    'Dining & Prep Area',
    'Sound System',
    'On-Site Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"Dr. B.R. Ambedkar Bhavan in Vijayapura","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'No single-use plastics.',
    'Events conclude by 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-hsn-townhall-75',
  'hassan-municipal-town-hall-hassan',
  'Hassan Municipal Town Hall',
  'Hassan City Municipal Council civic hall near N.R. Circle',
  'Centrally located near N.R. Circle in Hassan, this 500-seat municipal hall hosts public forums, educational events, and cultural programmes.',
  800.00,
  500,
  'N.R. Circle, Hassan',
  'B.M. Road, Near N.R. Circle, Hassan, Karnataka 573201',
  'Hassan',
  ARRAY[
    '500-Seat Municipal Hall',
    'Raised Stage & Audio System',
    'Parking Space',
    'Wheelchair Access'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Hassan Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Allotted by Hassan City Municipal Council.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-hsn-ambedkar-76',
  'dr-br-ambedkar-bhavan-hassan',
  'Dr. B.R. Ambedkar Bhavan, Hassan',
  'District community hall & convention venue in Salagame Road, Hassan',
  'Situated on Salagame Road in Hassan, Dr. B.R. Ambedkar Bhavan accommodates 550 guests with dining facilities for district assemblies, seminars, and family events.',
  750.00,
  550,
  'Salagame Road, Hassan',
  'Salagame Road, Near Dairy Circle, Hassan, Karnataka 573201',
  'Hassan',
  ARRAY[
    '550-Seat Convention Hall',
    'Dining Hall & Kitchen',
    'Sound System',
    'Parking Premises'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"Dr. B.R. Ambedkar Bhavan in Hassan","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered under Hassan district civic hall guidelines.',
    'Quiet hours at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-mnd-townhall-77',
  'mandya-municipal-town-hall-mandya',
  'Mandya Municipal Town Hall',
  'Central Mandya City Municipal Council assembly & community hall',
  'Located near Sanjay Circle in Mandya, the Municipal Town Hall provides a 450-seat venue for civic assemblies, farmers'' meetings, and community functions.',
  750.00,
  450,
  'Sanjay Circle, Mandya',
  'M.C. Road, Near Sanjay Circle, Mandya, Karnataka 571401',
  'Mandya',
  ARRAY[
    '450-Seat Municipal Hall',
    'Stage & PA System',
    'Wheelchair Entry',
    'Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Mandya Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Mandya City Municipal Council.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-mnd-ambedkar-78',
  'dr-br-ambedkar-bhavan-mandya',
  'Dr. B.R. Ambedkar Bhavan, Mandya',
  'District convention center on Subhash Nagar Road, Mandya',
  'Serving Mandya district in Subhash Nagar, Dr. B.R. Ambedkar Bhavan offers a 550-seat indoor hall and dining wing for social gatherings, educational conferences, and celebrations.',
  750.00,
  550,
  'Subhash Nagar, Mandya',
  'Subhash Nagar, Near District Stadium, Mandya, Karnataka 571401',
  'Mandya',
  ARRAY[
    '550-Seat Convention Hall',
    'Dining & Catering Prep Area',
    'Sound System',
    'On-Site Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"Dr. B.R. Ambedkar Bhavan in Mandya","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Plastic-free campus.',
    'Events conclude by 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-bdr-townhall-79',
  'bidar-municipal-town-hall-bidar',
  'Bidar Municipal Town Hall',
  'Central civic hall managed by Bidar City Municipal Council',
  'Situated near Ambedkar Circle in central Bidar, the Municipal Town Hall seats 450 guests for civic meetings, heritage workshops, and community functions.',
  700.00,
  450,
  'Ambedkar Circle, Bidar',
  'Near Dr. B.R. Ambedkar Circle, Bidar, Karnataka 585401',
  'Bidar',
  ARRAY[
    '450-Seat Municipal Hall',
    'Stage & Audio System',
    'Parking Premises',
    'Wheelchair Access'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Bidar Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered by Bidar City Municipal Council.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-bdr-basavakalyan-80',
  'anubhava-mantapa-community-hall-basavakalyan-bidar',
  'Anubhava Mantapa Community Hall, Basavakalyan',
  'Cultural & community convention hall in heritage Basavakalyan, Bidar',
  'Located in Basavakalyan in Bidar district, this 600-seat community hall hosts Vachana Sahitya seminars, spiritual dialogues, and regional community gatherings.',
  800.00,
  600,
  'Basavakalyan, Bidar',
  'Tripurantaka Road, Basavakalyan, Bidar, Karnataka 585327',
  'Bidar',
  ARRAY[
    '600-Seat Convention Hall',
    'Stage & Sound System',
    'Dining Hall',
    'Campus Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80","alt":"Anubhava Mantapa Community Hall in Basavakalyan Bidar","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Vegetarian and alcohol-free premises.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-rcr-townhall-81',
  'raichur-municipal-town-hall-raichur',
  'Raichur Municipal Town Hall',
  'Raichur City Municipal Council civic hall near Teen Kandil',
  'Centrally located in Raichur, this 450-seat municipal hall accommodates public hearings, workshops, and family gatherings with accessible ground-floor facilities.',
  700.00,
  450,
  'Teen Kandil, Raichur',
  'Gunj Road, Near Teen Kandil Circle, Raichur, Karnataka 584101',
  'Raichur',
  ARRAY[
    '450-Seat Municipal Hall',
    'Stage & Sound System',
    'Parking Space',
    'Wheelchair Access'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Raichur Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Raichur City Municipal Council.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-rcr-sindhanur-82',
  'sindhanur-taluk-community-hall-raichur',
  'Sindhanur Taluk Community Hall',
  'Regional Samudaya Bhavan serving Sindhanur taluk in Raichur district',
  'Located in Sindhanur, Raichur district, this 500-seat community hall serves agricultural cooperative meetings, cultural programmes, and family celebrations.',
  650.00,
  500,
  'Sindhanur, Raichur',
  'Kushtagi Road, Near Taluk Panchayat, Sindhanur, Raichur, Karnataka 584128',
  'Raichur',
  ARRAY[
    '500-Seat Community Hall',
    'Dining & Prep Area',
    'Sound System',
    'Parking Premises'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"Sindhanur Taluk Community Hall in Raichur","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Bookings approved via Sindhanur municipal office.',
    'Curfew at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-cta-townhall-83',
  'chitradurga-municipal-town-hall-chitradurga',
  'Chitradurga Municipal Town Hall',
  'Central civic auditorium near Gandhi Circle in Chitradurga',
  'Operated by the Chitradurga City Municipal Council near Gandhi Circle, this 450-seat hall hosts civic conventions, school events, and community gatherings.',
  700.00,
  450,
  'Gandhi Circle, Chitradurga',
  'B.H. Road, Near Gandhi Circle, Chitradurga, Karnataka 577501',
  'Chitradurga',
  ARRAY[
    '450-Seat Municipal Hall',
    'Stage & Microphones',
    'Wheelchair Entry',
    'Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Chitradurga Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Chitradurga City Municipal Council.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-cta-challakere-84',
  'challakere-taluk-samudaya-bhavan-chitradurga',
  'Challakere Taluk Samudaya Bhavan',
  'Public Samudaya Bhavan serving Challakere in Chitradurga district',
  'Serving Challakere taluk in Chitradurga district, this 400-seat Samudaya Bhavan offers affordable community booking slots with dining and parking support.',
  600.00,
  400,
  'Challakere, Chitradurga',
  'Pavagada Road, Near Municipal Office, Challakere, Chitradurga, Karnataka 577522',
  'Chitradurga',
  ARRAY[
    '400-Seat Community Hall',
    'Dining Hall',
    'PA Audio System',
    'On-Site Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"Challakere Taluk Samudaya Bhavan in Chitradurga","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered by Challakere Town Municipal Council.',
    'Curfew at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-ckm-townhall-85',
  'chikkamagaluru-municipal-town-hall-chikkamagaluru',
  'Chikkamagaluru Municipal Town Hall',
  'Central civic assembly hall on M.G. Road in Chikkamagaluru',
  'Located on Mahatma Gandhi Road in Chikkamagaluru, the Municipal Town Hall seats 450 guests for coffee-growers'' summits, civic meetings, and cultural programmes.',
  750.00,
  450,
  'M.G. Road, Chikkamagaluru',
  'M.G. Road, Near Azad Park, Chikkamagaluru, Karnataka 577101',
  'Chikkamagaluru',
  ARRAY[
    '450-Seat Municipal Hall',
    'Stage & Sound System',
    'Parking Premises',
    'Wheelchair Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Chikkamagaluru Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Chikkamagaluru City Municipal Council.',
    'Plastic-free premises.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-ckm-kadur-86',
  'kadur-taluk-samudaya-bhavan-chikkamagaluru',
  'Kadur Taluk Samudaya Bhavan',
  'Public Samudaya Bhavan serving Kadur & Birur in Chikkamagaluru district',
  'Located in Kadur town, this 400-seat Samudaya Bhavan provides a clean, accessible public space for community ceremonies, educational meets, and regional assemblies.',
  600.00,
  400,
  'Kadur, Chikkamagaluru',
  'B.H. Road, Near Taluk Office, Kadur, Chikkamagaluru, Karnataka 577548',
  'Chikkamagaluru',
  ARRAY[
    '400-Seat Community Hall',
    'Dining & Kitchen Area',
    'Sound System',
    'Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"Kadur Taluk Samudaya Bhavan in Chikkamagaluru","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Allotted via Kadur Town Municipal Council.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-ukd-townhall-87',
  'karwar-municipal-town-hall-uttara-kannada',
  'Karwar Municipal Town Hall',
  'Karwar City Municipal Council hall near Subhash Circle, Uttara Kannada',
  'Operated by the Karwar City Municipal Council, this 450-seat town hall supports coastal community meetings, Konkani cultural nights, and public workshops.',
  700.00,
  450,
  'Subhash Circle, Karwar',
  'M.G. Road, Near Subhash Circle, Karwar, Uttara Kannada, Karnataka 581301',
  'Karwar',
  ARRAY[
    '450-Seat Municipal Hall',
    'Stage & Audio System',
    'Wheelchair Entry',
    'Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Karwar Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Karwar City Municipal Council.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-ukd-sirsi-88',
  'sirsi-town-rangamandira-uttara-kannada',
  'Sirsi Town Rangamandira',
  'Malnad cultural & Yakshagana hall in Sirsi, Uttara Kannada',
  'Serving the Malnad uplands of Uttara Kannada in Sirsi, this 500-seat Rangamandira hosts Yakshagana performances, Marikamba cultural fests, and community conventions.',
  750.00,
  500,
  'Sirsi, Karwar',
  'Devikere Road, Near Town Municipal Office, Sirsi, Uttara Kannada, Karnataka 581401',
  'Karwar',
  ARRAY[
    '500-Seat Cultural Hall',
    'Stage & Lighting',
    'Artist Green Rooms',
    'Parking Premises'
  ],
  '[{"url":"https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80","alt":"Sirsi Town Rangamandira in Uttara Kannada","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Zero single-use plastics.',
    'Events conclude by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-kdg-townhall-89',
  'madikeri-municipal-town-hall-kodagu',
  'Madikeri Municipal Town Hall',
  'Madikeri City Municipal Council civic hall near Raja''s Seat Road, Kodagu',
  'Centrally located in Madikeri, the Municipal Town Hall seats 400 guests for Kodagu civic consultations, coffee & tourism workshops, and community functions.',
  750.00,
  400,
  'Town Hall Road, Madikeri',
  'General Thimmaiah Road, Near Municipal Office, Madikeri, Kodagu, Karnataka 571201',
  'Madikeri',
  ARRAY[
    '400-Seat Municipal Hall',
    'Stage & Sound System',
    'Parking Premises',
    'Wheelchair Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Madikeri Municipal Town Hall in Kodagu","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered by Madikeri City Municipal Council.',
    'Eco-friendly waste disposal mandatory.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-kdg-kushalnagar-90',
  'kushalnagar-community-hall-kodagu',
  'Kushalnagar Community Hall, Kodagu',
  'Public gathering hall on B.M. Road in Kushalnagar, Kodagu',
  'Situated along the Mysuru-Madikeri corridor in Kushalnagar, this 450-seat community hall hosts social celebrations, cooperative meetings, and cultural events.',
  700.00,
  450,
  'Kushalnagar, Madikeri',
  'B.M. Road, Near Bus Stand, Kushalnagar, Kodagu, Karnataka 571234',
  'Madikeri',
  ARRAY[
    '450-Seat Community Hall',
    'Dining & Kitchen Area',
    'Sound System',
    'Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"Kushalnagar Community Hall in Kodagu","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Kushalnagar Town Municipal Council.',
    'Curfew at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-bgk-townhall-91',
  'bagalkot-municipal-town-hall-bagalkot',
  'Bagalkot Municipal Town Hall',
  'Bagalkot City Municipal Council assembly hall in Vidyagiri',
  'Serving Bagalkot residents in Vidyagiri, this 450-seat municipal hall accommodates public assemblies, school functions, and community ceremonies.',
  700.00,
  450,
  'Vidyagiri, Bagalkot',
  'Vidyagiri Main Road, Bagalkot, Karnataka 587102',
  'Bagalkot',
  ARRAY[
    '450-Seat Municipal Hall',
    'Stage & Microphones',
    'Parking',
    'Wheelchair Access'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Bagalkot Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Bagalkot City Municipal Council.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-bgk-badami-92',
  'badami-heritage-community-hall-bagalkot',
  'Badami Heritage Community Hall',
  'Cultural & community pavilion serving Badami heritage town, Bagalkot',
  'Located near the Badami archaeological corridor in Bagalkot district, this 400-seat civic pavilion hosts Chalukya heritage briefings, folk arts, and community meetings.',
  650.00,
  400,
  'Badami, Bagalkot',
  'Station Road, Near Archaeological Museum, Badami, Bagalkot, Karnataka 587201',
  'Bagalkot',
  ARRAY[
    '400-Seat Cultural Pavilion',
    'Stage & Audio System',
    'Parking Premises',
    'Wheelchair Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1200&q=80","alt":"Badami Heritage Community Hall in Bagalkot","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Heritage zone noise and cleanliness norms apply.',
    'Events conclude by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-gdg-townhall-93',
  'gadag-betageri-municipal-town-hall-gadag',
  'Gadag-Betageri Municipal Town Hall',
  'Gadag-Betageri City Municipal Council civic hall near Tontadarya Math',
  'Administered by the Gadag-Betageri City Municipal Council, this 450-seat town hall serves public meetings, cooperative assemblies, and community functions.',
  700.00,
  450,
  'Betageri, Gadag',
  'Pala-Badami Road, Near Municipal Office, Gadag-Betageri, Karnataka 582101',
  'Gadag',
  ARRAY[
    '450-Seat Municipal Hall',
    'Stage & PA Audio',
    'Parking Space',
    'Wheelchair Access'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Gadag-Betageri Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Gadag-Betageri City Municipal Council.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-gdg-ambedkar-94',
  'dr-br-ambedkar-bhavan-gadag',
  'Dr. B.R. Ambedkar Bhavan, Gadag',
  'District convention bhavan on Mulgund Road in Gadag',
  'Located on Mulgund Road in Gadag, Dr. B.R. Ambedkar Bhavan offers a 500-seat community auditorium and dining wing for public conventions and family celebrations.',
  700.00,
  500,
  'Mulgund Road, Gadag',
  'Mulgund Road, Near District Administrative Complex, Gadag, Karnataka 582103',
  'Gadag',
  ARRAY[
    '500-Seat Convention Hall',
    'Dining & Prep Area',
    'Sound System',
    'On-Site Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"Dr. B.R. Ambedkar Bhavan in Gadag","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered under Gadag district civic hall rules.',
    'Curfew at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-hvr-townhall-95',
  'haveri-municipal-town-hall-haveri',
  'Haveri Municipal Town Hall',
  'Haveri City Municipal Council civic auditorium near Gandhi Circle',
  'Centrally positioned in Haveri, the Municipal Town Hall seats 450 guests for civic consultations, farmers'' forums, and community gatherings.',
  650.00,
  450,
  'Gandhi Circle, Haveri',
  'M.G. Road, Near Gandhi Circle, Haveri, Karnataka 581110',
  'Haveri',
  ARRAY[
    '450-Seat Municipal Hall',
    'Stage & Microphones',
    'Parking Premises',
    'Wheelchair Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Haveri Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Haveri City Municipal Council.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-hvr-ranebennur-96',
  'ranebennur-taluk-community-hall-haveri',
  'Ranebennur Taluk Community Hall',
  'Public community hall serving Ranebennur commercial hub in Haveri district',
  'Serving Ranebennur in Haveri district, this 500-seat community hall accommodates trade meetings, cultural programmes, and family functions.',
  650.00,
  500,
  'Ranebennur, Haveri',
  'P.B. Road, Near Municipal Office, Ranebennur, Haveri, Karnataka 581115',
  'Haveri',
  ARRAY[
    '500-Seat Community Hall',
    'Dining Annex',
    'Sound System',
    'On-Site Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"Ranebennur Taluk Community Hall in Haveri","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Allotted by Ranebennur City Municipal Council.',
    'Curfew at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-kpl-townhall-97',
  'koppal-municipal-town-hall-koppal',
  'Koppal Municipal Town Hall',
  'Koppal City Municipal Council assembly hall near Ashoka Circle',
  'Situated near Ashoka Circle in central Koppal, this 450-seat municipal hall hosts civic hearings, district seminars, and community functions.',
  650.00,
  450,
  'Ashoka Circle, Koppal',
  'Jawahar Road, Near Ashoka Circle, Koppal, Karnataka 583231',
  'Koppal',
  ARRAY[
    '450-Seat Municipal Hall',
    'Stage & Sound System',
    'Parking Space',
    'Wheelchair Entry'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Koppal Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Koppal City Municipal Council.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-kpl-gangavathi-98',
  'gangavathi-taluk-samudaya-bhavan-koppal',
  'Gangavathi Taluk Samudaya Bhavan',
  'Regional community hall serving Gangavathi & Anegundi belt in Koppal',
  'Located in Gangavathi, Koppal district, this 500-seat Samudaya Bhavan provides affordable municipal booking slots for weddings, cooperative meetings, and cultural events.',
  650.00,
  500,
  'Gangavathi, Koppal',
  'CBS Circle Road, Gangavathi, Koppal, Karnataka 583227',
  'Koppal',
  ARRAY[
    '500-Seat Community Hall',
    'Dining & Kitchen Area',
    'PA Audio System',
    'Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"Gangavathi Taluk Samudaya Bhavan in Koppal","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered by Gangavathi City Municipal Council.',
    'Curfew at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-klr-townhall-99',
  'kolar-municipal-town-hall-kolar',
  'Kolar Municipal Town Hall',
  'Central civic assembly hall near M.G. Road in Kolar',
  'Operated by the Kolar City Municipal Council on M.G. Road, this 450-seat town hall supports public meetings, dairy cooperative conferences, and community functions.',
  700.00,
  450,
  'M.G. Road, Kolar',
  'M.G. Road, Near Clock Tower, Kolar, Karnataka 563101',
  'Kolar',
  ARRAY[
    '450-Seat Municipal Hall',
    'Raised Stage & Audio',
    'Wheelchair Entry',
    'Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Kolar Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Kolar City Municipal Council.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-klr-kgf-100',
  'kgf-robertsonpet-community-hall-kolar',
  'K.G.F. Robertsonpet Community Hall',
  'Heritage municipal community hall in Robertsonpet, Kolar Gold Fields',
  'Serving Robertsonpet and Kolar Gold Fields in Kolar district, this 500-seat community hall hosts local cultural nights, sports associations, and family celebrations.',
  650.00,
  500,
  'Robertsonpet, Kolar',
  'First Cross, Robertsonpet, K.G.F., Kolar, Karnataka 563122',
  'Kolar',
  ARRAY[
    '500-Seat Community Hall',
    'Stage & Sound System',
    'Dining Annex',
    'Parking Premises'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"K.G.F. Robertsonpet Community Hall in Kolar","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Allotted by Robertsonpet City Municipal Council.',
    'Curfew at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-cbp-townhall-101',
  'chikkaballapur-municipal-town-hall-chikkaballapur',
  'Chikkaballapur Municipal Town Hall',
  'Central civic assembly hall near Shidlaghatta Circle, Chikkaballapur',
  'Located near Shidlaghatta Circle in Chikkaballapur, this 450-seat municipal hall serves public consultations, workshops, and neighborhood celebrations.',
  700.00,
  450,
  'Shidlaghatta Circle, Chikkaballapur',
  'M.G. Road, Near Shidlaghatta Circle, Chikkaballapur, Karnataka 562101',
  'Chikkaballapur',
  ARRAY[
    '450-Seat Municipal Hall',
    'Stage & Microphones',
    'Wheelchair Access',
    'Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Chikkaballapur Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Chikkaballapur City Municipal Council.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-cbp-chintamani-102',
  'chintamani-taluk-samudaya-bhavan-chikkaballapur',
  'Chintamani Taluk Samudaya Bhavan',
  'Regional Samudaya Bhavan serving Chintamani in Chikkaballapur district',
  'Situated in Chintamani town, this 500-seat Samudaya Bhavan accommodates agricultural seminars, weddings, and civic events across eastern Chikkaballapur.',
  650.00,
  500,
  'Chintamani, Chikkaballapur',
  'Bangalore Road, Near Taluk Office, Chintamani, Chikkaballapur, Karnataka 563125',
  'Chikkaballapur',
  ARRAY[
    '500-Seat Community Hall',
    'Dining & Kitchen Area',
    'Sound System',
    'Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"Chintamani Taluk Samudaya Bhavan in Chikkaballapur","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Allotted by Chintamani City Municipal Council.',
    'Curfew at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-rmn-townhall-103',
  'ramanagara-municipal-town-hall-ramanagara',
  'Ramanagara Municipal Town Hall',
  'Central civic hall near Railway Station Road in Ramanagara',
  'Managed by the Ramanagara City Municipal Council, this 450-seat town hall supports civic meetings, silk trade conferences, and community gatherings.',
  700.00,
  450,
  'Railway Station Road, Ramanagara',
  'Station Road, Near Municipal Office, Ramanagara, Karnataka 562159',
  'Ramanagara',
  ARRAY[
    '450-Seat Municipal Hall',
    'Stage & PA Audio',
    'Wheelchair Entry',
    'Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Ramanagara Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Ramanagara City Municipal Council.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-rmn-channapatna-104',
  'channapatna-silk-town-community-hall-ramanagara',
  'Channapatna Toy & Silk Town Community Hall',
  'Artisan & civic community auditorium in Channapatna, Ramanagara',
  'Located along B.M. Road in Channapatna, this 450-seat community hall hosts wooden toy artisan expos, cultural events, and family gatherings.',
  650.00,
  450,
  'Channapatna, Ramanagara',
  'B.M. Road, Near Taluk Office, Channapatna, Ramanagara, Karnataka 562160',
  'Ramanagara',
  ARRAY[
    '450-Seat Community Hall',
    'Exhibition & Craft Foyer',
    'Dining Annex',
    'On-Site Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1200&q=80","alt":"Channapatna Community Hall in Ramanagara","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered by Channapatna City Municipal Council.',
    'Curfew at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-ydg-townhall-105',
  'yadgir-municipal-town-hall-yadgir',
  'Yadgir Municipal Town Hall',
  'Yadgir City Municipal Council assembly & community hall near Station Road',
  'Centrally positioned in Yadgir, this 400-seat municipal hall accommodates civic meetings, educational workshops, and neighborhood celebrations.',
  650.00,
  400,
  'Station Road, Yadgir',
  'Station Road, Near Subhash Circle, Yadgir, Karnataka 585201',
  'Yadgir',
  ARRAY[
    '400-Seat Municipal Hall',
    'Stage & Microphones',
    'Wheelchair Entry',
    'Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Yadgir Municipal Town Hall","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Yadgir City Municipal Council.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-ydg-shorapur-106',
  'shorapur-taluk-community-hall-yadgir',
  'Shorapur Taluk Community Hall',
  'Public Samudaya Bhavan serving Shorapur (Surpur) in Yadgir district',
  'Located in historic Shorapur in Yadgir district, this 450-seat community hall provides accessible municipal booking slots for cultural events and civic gatherings.',
  600.00,
  450,
  'Shorapur, Yadgir',
  'Main Road, Near Taluk Office, Shorapur, Yadgir, Karnataka 585224',
  'Yadgir',
  ARRAY[
    '450-Seat Community Hall',
    'Dining Area',
    'Sound System',
    'Parking Premises'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"Shorapur Taluk Community Hall in Yadgir","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Allotted by Shorapur Town Municipal Council.',
    'Curfew at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-cmr-kollegal-107',
  'kollegal-municipal-town-hall-chamarajanagar',
  'Kollegal Municipal Town Hall',
  'Silk-weaving hub''s central municipal hall in Kollegal, Chamarajanagar',
  'Situated in Kollegal, Chamarajanagar district, this 500-seat municipal town hall serves public assemblies, silk weavers'' conventions, and community ceremonies.',
  700.00,
  500,
  'Kollegal, Chamarajanagar',
  'M.G. Road, Near Bus Stand, Kollegal, Chamarajanagar, Karnataka 571440',
  'Chamarajanagar',
  ARRAY[
    '500-Seat Municipal Hall',
    'Stage & PA Audio',
    'Dining Annex',
    'Parking Premises'
  ],
  '[{"url":"https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80","alt":"Kollegal Municipal Town Hall in Chamarajanagar","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Managed by Kollegal City Municipal Council.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-cmr-gundlupet-108',
  'gundlupet-taluk-samudaya-bhavan-chamarajanagar',
  'Gundlupet Taluk Samudaya Bhavan',
  'Public community hall serving Gundlupet & Bandipur corridor in Chamarajanagar',
  'Located in Gundlupet, Chamarajanagar district, this 400-seat Samudaya Bhavan supports agricultural workshops, eco-tourism briefings, and local family events.',
  600.00,
  400,
  'Gundlupet, Chamarajanagar',
  'Ooty Road, Near Taluk Office, Gundlupet, Chamarajanagar, Karnataka 571111',
  'Chamarajanagar',
  ARRAY[
    '400-Seat Community Hall',
    'Dining & Kitchen Area',
    'Sound System',
    'Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80","alt":"Gundlupet Taluk Samudaya Bhavan in Chamarajanagar","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Plastic-free zone.',
    'Curfew at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-vjn-rangamandira-109',
  'vijayanagara-district-rangamandira-hosapete',
  'Vijayanagara District Rangamandira, Hosapete',
  'District cultural theatre near Dam Road in Hosapete, Vijayanagara',
  'Serving the newly formed Vijayanagara district in Hosapete, this 550-seat Rangamandira hosts Hampi folk arts, regional theatre festivals, and cultural symposia.',
  850.00,
  550,
  'Dam Road, Hosapete',
  'T.B. Dam Road, Near District Stadium, Hosapete, Vijayanagara, Karnataka 583201',
  'Hosapete',
  ARRAY[
    '550-Seat Cultural Auditorium',
    'Stage Lighting & Sound System',
    'Artist Green Rooms',
    'On-Site Parking'
  ],
  '[{"url":"https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80","alt":"Vijayanagara District Rangamandira in Hosapete","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Administered by Vijayanagara District Kannada and Culture office.',
    'Events end by 10:00 PM.'
  ],
  '{"open":"08:00","close":"22:00","days":"Monday through Sunday"}'::jsonb
),
(
  'hall-ka-vjn-kampli-110',
  'kampli-municipal-community-hall-vijayanagara',
  'Kampli Municipal Community Hall',
  'Public community hall serving Kampli & Tungabhadra belt in Vijayanagara',
  'Located in Kampli in Vijayanagara district, this 400-seat municipal hall offers accessible community space for cooperative meetings, seminars, and family ceremonies.',
  600.00,
  400,
  'Kampli, Hosapete',
  'Main Road, Near Municipal Office, Kampli, Vijayanagara, Karnataka 583132',
  'Hosapete',
  ARRAY[
    '400-Seat Community Hall',
    'Dining & Prep Area',
    'PA Audio',
    'Parking Premises'
  ],
  '[{"url":"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80","alt":"Kampli Municipal Community Hall in Vijayanagara","credit":"Civic Venues / Karnataka"}]'::jsonb,
  FALSE,
  TRUE,
  ARRAY[
    'Allotted by Kampli Town Municipal Council.',
    'Curfew at 10:00 PM.'
  ],
  '{"open":"07:30","close":"22:00","days":"Monday through Sunday"}'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug,
  name = EXCLUDED.name,
  tagline = EXCLUDED.tagline,
  description = EXCLUDED.description,
  hourly_rate = EXCLUDED.hourly_rate,
  capacity = EXCLUDED.capacity,
  location = EXCLUDED.location,
  address = EXCLUDED.address,
  neighborhood = EXCLUDED.neighborhood,
  amenities = EXCLUDED.amenities,
  images = EXCLUDED.images,
  featured = EXCLUDED.featured,
  is_active = EXCLUDED.is_active,
  rules_and_policies = EXCLUDED.rules_and_policies,
  operating_hours = EXCLUDED.operating_hours,
  updated_at = NOW();

-- 2. Insert Sample Maintenance Windows
INSERT INTO public.maintenance_windows (
  id, hall_id, title, reason, start_time, end_time, status
) VALUES
(
  'maint-ndmc-01',
  'hall-ndmc-babar-01',
  'Semi-Annual Electrical & DG Backup Inspection',
  'Scheduled NDMC electrical safety audit and power backup servicing.',
  '2026-11-19T07:00:00Z',
  '2026-11-19T13:00:00Z',
  'SCHEDULED'
),
(
  'maint-ihc-02',
  'hall-ihc-stein-02',
  'Acoustic Panel & Projection Calibration',
  'Periodic calibration of 35mm projection and interpretation booths.',
  '2026-11-24T08:00:00Z',
  '2026-11-24T14:00:00Z',
  'SCHEDULED'
),
(
  'maint-mumbai-03',
  'hall-mumbai-ravindra-03',
  'Main Stage Rigging & Fire Safety Drill',
  'Annual stage fly-bar inspection and municipal fire safety certification.',
  '2026-11-23T06:00:00Z',
  '2026-11-23T18:00:00Z',
  'SCHEDULED'
)
ON CONFLICT (id) DO NOTHING;

-- 3. Insert Initial Sample Bookings
INSERT INTO public.bookings (
  id, reference_number, hall_id, requester_name, requester_email,
  requester_phone, requester_org, event_name, event_type,
  expected_attendees, special_requests, start_time, end_time,
  status, reviewed_by, reviewed_at, decision_notes
) VALUES
(
  'bkg-ndmc-101',
  'REQ-2026-8041',
  'hall-ndmc-babar-01',
  'Ananya Deshmukh',
  'ananya.deshmukh@example.org',
  '+91 98110 23456',
  'Bengali Market Cultural Welfare Society',
  'Annual Autumn Classical Music & Cultural Evening',
  'Cultural & Heritage Celebration',
  190,
  'Requires stage microphone setup and catering prep access.',
  '2026-11-20T14:00:00Z',
  '2026-11-20T21:00:00Z',
  'APPROVED',
  NULL,
  '2026-11-10T11:30:00Z',
  'NDMC Barat Ghar permit and ID verification completed.'
),
(
  'bkg-ndmc-103',
  'REQ-2026-8302',
  'hall-ndmc-babar-01',
  'Farhan Siddiqui',
  'farhan.siddiqui@example.org',
  '+91 98114 66987',
  'Dilli Craft & Handloom Collective',
  'Winter Handloom Artisans Showcase',
  'Cultural & Heritage Celebration',
  180,
  'Early morning load-in for weaver display tables.',
  '2026-11-28T10:00:00Z',
  '2026-11-28T18:00:00Z',
  'PENDING',
  NULL,
  NULL,
  NULL
),
(
  'bkg-ihc-201',
  'REQ-2026-8150',
  'hall-ihc-stein-02',
  'Dr. Meera Krishnan',
  'meera.krishnan@example.com',
  '+91 98201 89043',
  'Urban Ecology & Yamuna Trust',
  'Urban Wetlands Conservation Symposium',
  'Civic / Non-profit Workshop',
  320,
  'Dual projection screen and simultaneous translation headset setup.',
  '2026-11-21T09:00:00Z',
  '2026-11-21T13:00:00Z',
  'APPROVED',
  NULL,
  '2026-11-13T16:20:00Z',
  'IHC convention desk clearance confirmed.'
)
ON CONFLICT (id) DO NOTHING;
