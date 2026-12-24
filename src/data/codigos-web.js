// Productos que un supermercado cargó en su web con otro código de barras que el oficial.
// Coinciden marca, tamaño, nombre y precio de lista, y el usuario aprobó la lista:
// nunca se agregan solo por parecido de nombre.
//   { [cadena]: { [código oficial]: código en la web } }
export const CODIGOS_WEB = {
  masonline: {
    "4005808979677": "4005900573766", // Desodorante Antit Dry Impact Nivea Men 150 Ml
    "7790520995285": "7790520014177", // Desinfectante De Ambientes Y Elimina Olores Lysoform Original En Aerosol 360ml
    "7791130002844": "7791130144506", // Limpia Vidrios Procenex Repuesto Económico 420 Ml
    "7791130683524": "7791130148245", // Limpiador Líquido Pisos Procenex 2 En 1 Lavanda 900 Ml
    "7791130683661": "7791130148009", // Limpiador Líquido Pisos Procenex 2 En 1 Marina 900 Ml
    "7791130683760": "7791130148283", // Limpiador Líquido Pisos Procenex 2 En 1 Lavanda 1,8 Lts
    "7791130683777": "7791130148368", // Limpiador Líquido Pisos Procenex 2 En 1 Flores De Jardín 1,8 Lts
    "7791130683784": "7791130148016", // Limpiador Líquido Pisos Procenex 2 En 1 Marina 1,8 Lts
    "7791130683838": "7791130001991", // Limpiador Líquido Pisos Procenex 2 En 1 Jazmín 1,8 Lts
    "7791290792838": "7791290790926", // Jabón Líquido Skip Bio-Enzimas Concentrado 500ml
    "7798119220183": "7798119220237", // Bebida Energizante Speed 473 Cc
    "7798338290028": "7798338290912", // Leche Entera Las Tres Niñas Clásica 1 L
    "7791620188225": "7791620187822", // Margarina Margadan 200 G
    "7791130002431": "8000580204906", // Abrillantador Para Lavavajillas Finish 400ml
    "7791293048475": "7791293046235", // Antitranspirante Dove Fresh Care Pepino 150ml
    "7791293048482": "7791293046242", // Antitranspirante Dove Fresh Care Pomelo 150ml
    "7793253003791": "7793253005801", // Lavandina En Gel Ayudin Original 700 Ml
    "7790520995582": "7790520012685", // Cera Líquida Pisos Cerámicos Blem Incoloro Repuesto Económico 450ml
    "7790520995315": "7790520014184", // Desinfectante Elimina Olores Lysoform Lavanda 360 Ml
    "7791293012087": "7791293043210", // Desodorante Dove Men Comfort Protection 150ml
    "7622201703080": "7622201807436", // Jugo En Polvo Clight Manzana Deliciosa 7 G
    "7622201703110": "7622201807467", // Jugo En Polvo Clight Naranja 8 G
    "7622201703141": "7622201807498", // Jugo En Polvo Clight Naranja Dulce 7,5g
    "7793253003814": "7793253005825", // Lavandina En Gel Floral Ayudin Botella 700 Ml
    "7793253003807": "7793253005818", // Lavandina En Gel Ayudín Pureza Cítrica 700 Ml
    "7794000006485": "7794000004993", // Mostaza Savora Original 500 G
    "7790070036346": "7790070035141", // Acelga Lucchetti Congelada 450 G
    "7790139004941": "7790139003371", // Aceto Espeso Favinco 250 Ml
    "7790139004965": "7790139003364", // Aceto Espeso Favinco 500 Ml
    "7509552840353": "7898587775021", // Acondicionador Elvive Oleo Extraordinario Coco 200ml
    "7509552844405": "7509552914030", // Acondicionador Fructis Goodbye Daños 350ml
    "7509552877106": "7509552844184", // Acondicionador Fructis Hair Food Aloe 300ml
    "7509552874129": "7509552844207", // Acondicionador Fructis Hair Food Coco 300ml
    "7509552874099": "7509552844221", // Acondicionador Fructis Hair Food Palta 300ml
    "7509552823912": "7509552805383", // Acondicionador Fructis Goodbye Daños 200ml
    "7798140256656": "650240014581", // Tio Nacho Acondicionador Aclarante V2 415 Ml
    "7798140256731": "7798140251699", // Tio Nacho Acondicionador Engrosador V2 415 Ml
    "7798140256779": "7798140251286", // Tio Nacho Acondicionador Herbolaria Milenaria V2 415 Ml
    "4005900359261": "4005900737069", // Agua Micelar 5 En 1 Nivea Refrescante Para Piel Normal 200 Ml
    "7501054541172": "7702003007026", // Agua Micelar 5 En 1 Nivea Refrescante Para Piel Normal X 400 Ml
    "7791913000531": "7791913000548", // Agua Saborizada Livra Naranja 1.5l
    "7790895640476": "779089564047", // Agua Saborizada Aquarius Pera 1.5l
    "7792900990859": "400100742358", // Ajo Deshidratado Dos Anclas X 20g
    "8445290068507": "7613287377418", // Alimento Para Gato Adulto Cat Chow Carne Y Pollo 500 G
    "8445290057365": "7613287377210", // Alimento Para Gato Adulto Cat Chow Pescado Y Pollo 500 Gr
    "8445290067401": "7613287377258", // Alimento Gato Cat Chow Adulto Pescado Y Pollo 3kg
    "7791293048505": "7791293046266", // Antitranspirante Dove Fresh Care Pera 150ml
    "7506306241183": "7791293008141", // Desodorante Antitranspirante Dove Original En Aerosol 150ml
    "7793253003272": "7793253099220", // Aromatizante De Tela Fraganza Sedosa Primavera Repuesto Poett X 250 Ml
    "7793253003289": "7793253099237", // Aromatizante De Tela Fraganza Suavidad De Algodón Repuesto Poett X 250 Ml
    "7791476009019": "7791476009002", // Arvejas Partidas Egran 400 Gr
    "7891010099725": "7891", // Jabón Barra De Limpieza Facial Neutrogena Deep Clean 80gr
    "7790580132293": "7790580127749", // Bizcochuelo Aguila Vainilla 530g
    "7790070035936": "7790070989567", // Patitas De Pollo Granja De Sol 400 G
    "7790580119065": "7790580300401", // Bombones De Chocolate Blanco Bon O Bon 270 G
    "7791150019112": "7791568005929", // Budín Steinhauser Sabor Naranja 250 G
    "7790380023418": "7798153810500", // Cacao En Polvo Toddy Extremo 360 G
    "7790380023401": "7798153810494", // Cacao En Polvo Toddy Original 180g
    "7804923025255": "7804923060508", // Cera En Perlas Millefiori 100 G
    "7798270243571": "681131411813", // Avena Check Arrollada 400 G
    "7798153719124": "7798153712514", // Fideos Check Dedalitos 500 G
    "7798153719100": "7798153712538", // Fideos Check Mostachol 500 G
    "7798270243533": "605388714992", // Garbanzos Check 400 G
    "7798270243557": "681131411493", // Maíz Check Pisingallo 400 G
    "7798270246701": "605388342768", // Ravioles Check Cuatro Quesos 500 G
    "7798270246695": "605388342843", // Ravioles Check De Pollo Y Verdura 500 G
    "7622300990114": "7790114900657", // Chocolate Milka Leche 150g
    "7790045001584": "7791019000213", // Copos De Maíz Granix Tradicionales 160 G
    "7791293033099": "7791520023718", // Crema Corporal St. Ives Reafirmante 532ml
    "7790787030132": "7790787949717", // Crema De Leche Ilolay 200 Ml
    "7501056324889": "7501", // Crema De Limpieza Ponds C Pepino 100g
    "4005900717238": "4005900718556", // Crema De Manos Nivea Q10 Antiarrugas 100ml
    "7794640173165": "7794640171512", // Crema Para Manos Hinds Anti-Age Lift 90 Ml
    "7790520024947": "7790520010605", // Desinfectante Concentrado Lysoform Cítrica Limpieza Diaria Y Desinfección Del Hogar 420ml
    "7790520024954": "7790520010612", // Desinfectante Lysoform Concentrado Lavanda 420ml
    "7790520996978": "7790520990624", // Desinfectante Lysoform Elimina Olor Lavanda 495ml
    "7790520996947": "7790520990655", // Desinfectante Elimina Olores Lysoform Original 285 Ml
    "7791293022819": "7791293043265", // Antitranspirante Dove Men Invisible Dry 150ml
    "7790740500672": "7790740500610", // Antitranspirante Plusbelle Original150 Ml
    "7791293043845": "7791293041131", // Desodorante Axe Gold Vainilla 150ml
    "7791293043791": "7791293041087", // Desodorante Axe Marine 150ml
    "7791293043807": "7791293041094", // Desodorante Axe Musk 150ml
    "7790740500689": "7790740500627", // Antitranspirante Plusbelle Aloe Y Bambú 150 Ml
    "7791293044477": "7791293040950", // Talco Efficient Rexonaoriginal 100g
    "7791293044491": "7791293040967", // Talco Efficient Rexona Original 200g
    "7791290794108": "7791290792562", // Detergente Cif Bioactive Lima 300ml
    "7791290794115": "7791290792616", // Detergente Cif Bioactive Lima 500ml
    "7791290794054": "7791290792555", // Detergente Cif Bioactive Limón 300ml
    "7791290794061": "7791290792609", // Detergente Cif Bioactive Limón 500ml
    "7791290794269": "7791290792692", // Detergente Líquido Ala Concentrado Limón 450ml
    "7792360096825": "7792360072522", // Galletitas Chocolate Blanco Donuts Bonafide 78g
    "7790742625403": "7790742104403", // Dulce De Leche La Serenísima Colonial 1 Kg
    "7790742625106": "7790742104205", // Dulce De Leche La Serenísima Colonial 250 G
    "7790742067005": "7790742062505", // Dulce De Leche La Serenísima Repostero 400 G
    "7790244001453": "7790244941414", // Dulce De Leche San Ignacio Tradición 400 G
    "8005709204041": "8005709804043", // Fideos Armando Lo Spaghetto 500 G
    "7790070320292": "7790070342027", // Fideos Tallarin Favorita 500 G
    "7791540053153": "7791540051784", // Espumante Frizze Blue Lata 473 Ml
    "7622202218729": "40003150111", // Galletitas Dulces Duquesa 345 G
    "7790040136083": "7790040882102", // Galletitas Hogareñas Sesamo X 167g
    "7798054220293": "7798054220149", // Galletitas Pepas Terepin Membrillo 500gr
    "7790040147720": "7790040143357", // Galletitas Bagley Surtido 400g
    "7792360092308": "779236009230", // Garrapinada De Mani Bonafide 80 G
    "7790895064364": "7790895640896", // Gaseosa Lima Limón Sprite Zero 354 Ml
    "7790895010101": "7790895643903", // Gaseosa Schweppes Pomelo Zero 354ml
    "4005900938534": "42231486", // Gel Exfoliante Facial Nivea Purificante 75ml
    "7793742003233": "7793742004704", // Gel Dermaglós Post Solar Refrescante 150g
    "7793281493649": "7798260740288", // Hamburguesa De Cerdo Unión Ganadera 2 U 166 G
    "7790360026576": "7790360966810", // Hamburguesa Swift Clásica 4 U 320 G
    "7790787960767": "7790787949663", // Leche Ilolay Deslactosada 1l
    "7790520997678": "7790520997944", // Insecticida Raid Casa Y Jardín Mata Moscas Y Mosquitos En Aerosol 360cc
    "7791290793453": "7791290791930", // Jabón En Barra Ala Ecolavado 200g
    "7791290793460": "7791290791947", // Jabón En Barra Ala Ecolavado 400g
    "7791293051208": "7898422746759", // Jabón En Barra Dove Original 90g
    "7791293050843": "7791293044248", // Jabón En Barra Lux Jazmín Cremoso 120g
    "7791293050874": "7791293044279", // Jabón En Barra Lux Rosas Francesas 120g
    "7791293050973": "7791293049076", // Jabón En Barra Rexona Bamboo 120g
    "7791293050980": "7791293049083", // Jabón En Barra Rexona Cotton Fresh 120g
    "7791293051000": "7791293049106", // Jabón En Barra Rexona Nutritive Orchid 120g
    "7791290792104": "7791290790629", // Jabón En Polvo Ala Matic Máxima Remoción 3kg
    "7791290792081": "7791290790599", // Jabón En Polvo Ala Matic Máxima Remoción 800g
    "7791290792012": "7791290790964", // Jabón Líquido Ala Matic Máxima Remoción 800ml
    "7791293046150": "7791293040332", // Jabón Líquido Dove Antibacterial 220ml
    "7791293046112": "7891150017849", // Jabón Líquido Dove Nutrición Profunda 250ml
    "7509546053776": "7509546070261", // Jabon Liquido Palmolive Naturals®coco Y Algodon 221ml
    "7798124362649": "7798124362274", // Jabón Líquido Para Ropa Ecovita Evolution Botella 3l
    "7798124362342": "7798124362076", // Jabon Liquido Para Ropa Ecovita Intense 3lt
    "7891024027226": "7509546071954", // Jabón Líquido Protex Balance 200 Ml
    "7891024115862": "7509546053073", // Jabón Líquido Protex Men 250 Ml
    "7791290792791": "7791290790872", // Jabón Líquido Skip Bio-Enzimas 3l
    "7791290792814": "7791290790889", // Jabón Líquido Skip Bio-Enzimas 800ml
    "7793008018940": "7793008016625", // Jabón Líquido Villeneuve Floral Hidr Nutri Dp 200 Cc.
    "7790625001027": "7790625001034", // Jamón Crudo Lario Feteado 120 G
    "7790895647017": "7790895064340", // Jugo Cepita Del Valle Manzana 1l
    "7798085681490": "7798085681421", // Jugo De Naranja Citric Clásico Bidón 3 Lt
    "7798085681445": "7798085680707", // Jugo De Naranja Citric Tetra 250 Ml
    "7798085681452": "7798085680127", // Jugo De Naranja Citric 500 Ml
    "7798085681933": "7798085681544", // Jugo Citric De Naranja Y Durazno Citric 1 L
    "7798085681971": "7798085681551", // Jugo Citric De Naranja Y Mango 1 L
    "7622201702625": "7622201807559", // Jugo En Polvo Clight Ananá 7 G
    "7622201702656": "7622201807580", // Jugo En Polvo Clight Limonada 8 G
    "7622201704148": "7622201807764", // Jugo En Polvo Clight Mandarina 8 G
    "7622201703059": "7622201807733", // Jugo En Polvo Clight Manzana Verde 7,5 G
    "7622201702717": "7622201807634", // Jugo En Polvo Clight Naranja Durazno 7,5 G
    "7622201702687": "7622201807610", // Jugo En Polvo Clight Naranja Mango 7 G
    "7622201703202": "7622201807672", // Jugo En Polvo Clight Pera 7 G
    "7622201703172": "7622201807528", // Jugo En Polvo Clight Pomelo Rosado 8 G
    "7622201745967": "7622201816674", // Jugo En Polvo Tang Ananá 15 G
    "7622201745936": "7622201816643", // Jugo En Polvo Tang Durazno 15 G
    "7622201746490": "7622201681999", // Jugo En Polvo Tang Frutilla 15 G
    "7622201735685": "7622201815042", // Jugo En Polvo Tang Limonada Dulce 15 G
    "7622201705992": "7622201814854", // Jugo En Polvo Tang Manzana 15 G
    "7622201735715": "7622201816490", // Jugo En Polvo Tang Multifruta 15 G
    "7622201705961": "7622201814830", // Jugo En Polvo Tang Naranja 15 G
    "7622201735777": "7622201816551", // Jugo En Polvo Tang Naranja Banana 15 G
    "7622201735340": "7622201814946", // Jugo En Polvo Tang Naranja Dulce 15 G
    "7622201745707": "7622201816582", // Jugo En Polvo Tang Naranja Durazno 15 G
    "7622201746018": "7622201816704", // Jugo En Polvo Tang Naranja Lima 15 G
    "7622201735371": "7622201814977", // Jugo En Polvo Tang Naranja Mango 15 G
    "7622201735746": "7622201816520", // Jugo En Polvo Tang Pomelo Rosado 15 G
    "7622201745738": "7622201816612", // Jugo En Polvo Tang Sabor Pera 15 G
    "7622201746117": "7622201816766", // Jugo En Polvo En Polvo Tang Uva 15 G
    "7622201717414": "7622300861049", // Jugo En Polvo Verao Sabor Naranja 7g
    "7790742172105": "7790742214201", // Bebida Láctea La Serenisima Protein Chocolate Intenso 1l
    "7793253006716": "7793253005627", // Lavandina Ayudin Original 4l
    "7793253003821": "7793253005832", // Lavandina En Gel Ayudín Menta 700 Ml
    "7793253003869": "7805025697302", // Lavandina En Gel Ayudín Original 1,5 Lt
    "7793253005856": "7805025697265", // Lavandina En Gel Ayudin Original 500ml
    "7793253003876": "7805025697326", // Lavandina En Gel Ayudín Pureza Cítrica 1.5 Lt
    "7790787002535": "7790787949656", // Leche Descremada Ilolay 1 Lt
    "7798181641480": "7798176000759", // Leche En Polvo Sancor Bebé 1 Advanced 800 G
    "7798181641497": "7798176000766", // Leche En Polvo Sancor Bebé 2 Advanced 800 G
    "7798095172384": "7798095171370", // Leche En Polvo Purisima Descremada Plus 800 G
    "7792410504324": "7791560126639", // Licor Tia Maria 690ml
    "7793253005474": "7790132000025", // Limpiador Antihongos Ayudín Removedor Activo (Gatillo) 500 Ml
    "7793253005290": "7793253179274", // Limpiador De Baño Ayudín Limpieza Activa (Envase Económico) 900 Ml
    "7793253005276": "7793253179052", // Limpiador De Baño Ayudín Limpieza Activa (Gatillo) 500 Ml
    "7793253005306": "7793253400040", // Limpiador De Cocina Ayudín Poder Activo (Gatillo) 500 Ml
    "7791290794221": "7791290792500", // Limpiador En Crema Cif Multiuso Original 500ml
    "7791130002776": "7791130145510", // Limpiador Baño Procenex Repuesto Económico 420 Ml
    "7791130683876": "7791130143455", // Limpiador Líquido Pisos Procenex 2 En 1 Marina 5 Lts
    "7790520018632": "7790520012463", // Limpiador Líquido Vidrios Y Multiusos Mr Músculo Original Gatillo 500ml
    "7790079019562": "400069226173", // Lomo De Cerdo Feteado Paladini 120 Gr
    "7790520028877": "7790520995469", // Lustramuebles Blem Lavanda 360 Ml
    "7790520028747": "7790520995445", // Lustramuebles Blem Original 360 Ml
    "7798126073031": "7798126071723", // Magdalena Gaona Coco Con Dulce De Leche 215g
    "7791476036114": "7791476036008", // Maiz Pisingallo Egran 400 G
    "7798178801651": "7798178802115", // Malvaviscos Buffys Fresa 12g
    "7798178801637": "7798178801873", // Malvaviscos Buffys Frutal 12g
    "7798151953254": "7798151952769", // Manteca De Maní Maní King Original 350 G
    "7798344910286": "7794480000027", // Manteca Sys 200 G
    "7798344910279": "7794480000010", // Manteca Sys 100 G
    "7509552874013": "7509552828962", // Mascarilla Fructis Hair Food Palta 350ml
    "7794000006072": "7794000008984", // Mayonesa Hellmanns Clásica 475 G
    "7791866001357": "7791866001371", // Mayonesa Natura 1000 Cc
    "7613035379213": "7501059289956", // Café Instantáneo Nescafé® Descafeinado 100 G
    "7891000368893": "7891000276990", // Chocolate Con Castañas Nestlé® Diplomata 80 Gr
    "7790070034410": "7790070034311", // Nuggets De Pollo Granja Del Sol 400 G
    "7790150540336": "7790150540350", // Oregano Alicante St 50gr
    "7790580136550": "7793360125331", // Orégano La Campagnola 23 G
    "7891024135020": "7793100111792", // Pasta Dental Colgate Total Whitening Con Flúor 90g
    "7509546686516": "7509546677576", // Pasta Dental Colgate Triple Acción 140 G
    "7509546686509": "7509546677583", // Pasta Dental Colgate Triple Acción 180 G
    "7509546686523": "7509546677569", // Pasta Dental Colgate Triple Acción 90 G
    "7793100111891": "7891024137802", // Pasta Dental Colgate Ultra Blanco 90g
    "7792389080324": "7792389080300", // Pastillas Para Inodoro Jardin Pino 25g
    "7790580136079": "7793360125027", // Pimienta Negra La Campagnola Molida 23 G
    "7790580136529": "7793360124938", // Pimentón La Campagnola 48 G
    "7790740000318": "7790740509187", // Acondicionador Plusbelle Brillo 1lt
    "7790740000325": "7790740509194", // Acondicionador Plusbelle Frescura 1lt
    "7790740000349": "7790740509217", // Acondicionador Plusbelle Nutricion 1lt
    "7790740000363": "7790740509255", // Acondicionador Plusbelle Proteccion 1lt
    "7790740000332": "7790740509200", // Acondicionador Plusbelle Suavidad 1lt
    "7790740000493": "7790740509026", // Acondicionador Plusbelle Esencia Largo Saludable 970ml
    "7790740000486": "7790740509019", // Acondicionador Plusbelle Esencia Restauracion 970ml
    "7790740000431": "7790740508968", // Shampoo Plusbelle Esencia Control Frizz 970ml
    "7790740000455": "7790740508982", // Shampoo Plusbelle Esencia Largo Saludable 970ml
    "7790740000448": "7790740508975", // Shampoo Plusbelle Esencia Restauracion 970ml
    "7790740000233": "7790740509088", // Shampoo Plusbelle Brillo 1 Lt
    "7790740000257": "7790740509101", // Shampoo Plusbelle Suavidad 1lt
    "7622201812652": "7791249451472", // Postre De Maní Mantecol Clásico 111g
    "7622201812676": "7791249420911", // Mantecol Marmolado 111 Gr
    "4006000005478": "7791969850616", // Protector Labial Humectante Nivea Essential Original Care Para Todo Tipo De Piel 4,8 G
    "7793742004735": "7793742004797", // Protector Solar Dermaglós Fps 30 Emulsión 200ml
    "7793742004728": "7793742004803", // Protector Solar Dermaglós Fps 40 Emulsión 200ml
    "7793742004711": "7793742004810", // Protector Solar Dermaglós Fps 50 Emulsión 200ml
    "7793742003790": "7793742004674", // Protector Solar Niños Dermaglós Fps50 Emulsión X180ml
    "7790580136086": "7793360125355", // Provenzal La Campagnola 23 G
    "7798262020043": "7798262020159", // Puré Zummy Manzana Y Durazno 90g
    "7798262020036": "7798262020142", // Puré Zummy De Manzana 90 G
    "7798262020104": "7798262020166", // Puré Zummy De Pera 90 G
    "7798262020135": "7798262020173", // Puré Zummy Mix Frutal 90g
    "7791564136535": "7791564006081", // Queso Azul Bavaria Trozado 125 G
    "7791564000294": "7791564000096", // Queso Santa Rosa Azul 140 G
    "7798183020429": "7798183020221", // Queso Formagge Camembert 200 G
    "7793913013207": "7793913001006", // Queso Crema Tregar Clásico 190 G
    "7793913013214": "7793913001655", // Queso Crema Tregar Light 190 G
    "7790742373908": "7790742344106", // Queso La Serenisima Untable Cremón Original 280g
    "7790742223203": "7793940692000", // Queso Rallado La Serenísima Reggianito 175 G
    "7790742223104": "7793940797002", // Queso Rallado La Serenísima Reggianito 130 G
    "7790742222909": "7793940328008", // Queso Rallado La Serenísima Reggianito 35 G
    "7793253003265": "7793253002862", // Quitamanchas Ropa Blanca Ayudín Blanco Supremo Repuesto 650 Ml
    "7793253003234": "7793253940102", // Quitamanchas Colores Vivos Repuesto Ayudín X 400 Ml
    "7793253003241": "7793253187897", // Quitamanchas Colores Vivos Repuesto Ayudín X 650 Ml
    "7790742114204": "7790742114105", // Ricota Semigrasa García Baja En Sodio 500 G
    "7792900092706": "7798105583032", // Sal Fina Dos Estrellas 500g
    "7791004000099": "400092851014", // Sal Gruesa Celusal Paquete 1 Kg
    "7792900614021": "7792900006826", // Sal Gruesa Salero Dos Anclas X 500gr
    "7798260740196": "7793281493397", // Salchichas Alemanas Unión Ganadera Delicatessen 5 U 445 G
    "7798260740134": "7793281000212", // Salchichas Unión Ganadera Cortas 6 U 190 G
    "7790079022661": "7790079000898", // Salchichón Paladini Triple Familiar 300 Gr
    "7798181641534": "7798176009790", // Leche Infantil En Polvo Sancor Bebé Advanced 3 800g
    "7501056344047": "7891150014336", // Shampoo Anticaspa Clear Caída Control 200 Ml
    "7509552925890": "7898587762243", // Shampoo Elvive Oleo Extraord. Rizos 400ml
    "7509552874143": "7509552844177", // Shampoo Fructis Hair Food Aloe 300ml
    "7509552823868": "7509552805345", // Shampoo Fructis Goodbye Daños 200ml
    "7500435155830": "7500435168250", // Shampoo Pantene Bambú Nutre Y Crece 200ml
    "7790740001803": "7790740508937", // Shampoo Plusbelle Esencial Oleo De Coco 700 Cc.
    "7798140256724": "7798140251644", // Tio Nacho Shampoo Engrosador V2 415 Ml
    "7798140256762": "650240015670", // Tio Nacho Shampoo Herbolaria Milenaria V2 415 Ml
    "7791540000218": "7791540000225", // Sidra Dada 750 Ml
    "7790236001768": "7790236000273", // Sorrentinos La Salteña Jamón Y Muzzarella 300 G
    "7791293050621": "7791293046785", // Spray Fijador Tresemme Ultra Fine Hold 311g
    "7791293049694": "7891150089525", // Spray Tresemme Protector Térmico Antifrizz 120ml
    "7790990000595": "7790990012314", // Suavizante Suave Federal Caricias De Algodón 900 Ml
    "7798124362533": "7798124360768", // Suavizante Para Ropa Ecovita Lirios Ylang 900 Ml
    "7798124362540": "7798124360751", // Suavizante Para Ropa Ecovita Orquideas Y Muguet 900 Ml
    "7798105510342": "7798105510601", // Tapa Empanada Criolla Delicias Doradas 330 Gr
    "7798105510144": "7798105510595", // Tapas Para Empanadas Horno Delicias Doradas 330g
    "7790150240526": "7790150696842", // Té La Virginia Frutas Tropicales 40g
    "7790380034131": "7790380012054", // Turrón De Maní Georgalos Miel 280 Gr
    "7790380034100": "7790380013648", // Turron Con Dulce De Leche Georgalos Pepipan 90 Gr
    "7791540050251": "7791540047008", // Vino Blanco Dada 6 Honey 750 Ml
    "7790314001956": "7790314000218", // Vino Blanco Rey De Copas 1 L
    "7797942007077": "40003750106", // Vino Finca Natalina Autentico Sauvignon Blanc 750 Ml
    "7797942007084": "40003750120", // Vino Blanco Finca Natalina Auténtico Torrontes 750 Ml
    "7798099594601": "7798099594618", // Vino Blanco La Poderosa Dulce Natural 750 Ml
    "7790945006818": "7790945005224", // Vino Blanco Sade Dulce Natural 750 Ml
    "7791843009154": "7791843002124", // Vino Tinto Los Haroldos Estate Cabernet Sauvignon 750ml
    "7790415129047": "7790415130630", // Vino Tinto Circus Malbec 750 Ml
    "7790415001916": "7790415001923", // Vino Tinto Escorihuela Gascon Gran Reserva Malbec 750 Ml
    "7797942007046": "40003750182", // Vino Tinto Finca Natalina Auténtico Malbec 750 Ml
    "5010106113073": "7792410131025", // Whisky Ballantines 700ml
    "5000267013602": "7791250001604", // Whisky Red Label Johnnie Walker 1 Lt
    "7792410532181": "40003800061", // Whisky Blenders Pride 1 L
    "7792410532167": "40003750069", // Whisky Blenders Pride 750 Ml
    "7791337009684": "7791337008304", // Yogur Bebible Gran Compra Frutilla 900g
    "7791337009691": "7791337008281", // Yogur Bebible Gran Compra Vainilla 900g
    "7791337009639": "7791337008144", // Yogur Bebible Ser Frutilla 900g
    "7791337009622": "7791337008151", // Yogur Bebible Ser Vainilla 900g
    "7794820903230": "7794820902752", // Yogur Cremoso Milkaut Frutilla 120 G
    "7794820903223": "7794820902769", // Yogur Cremoso Milkaut Vainilla 120 G
    "7794820902264": "7794820015162", // Yogur Bebible Milkaut Frutilla 900 G
    "7794820902257": "7794820015179" // Yogur Bebible Milkaut Vainilla 900 G
  },
  jumbo: {
    "4005808257584": "8412300816113", // Desodorante Femenino Nivea Dry Comfort Roll On 50 Ml
    "4005808257553": "8412300816106", // Desodorante Nivea Men Active Dry Impact Roll On 50 Ml
    "7791130002844": "7791130144506", // Procenex Limpiador De Vidrios Repuesto 420ml
    "7798119220183": "7798119220237", // Energizante Speed Unlimited 473cc
    "7805010002258": "8000580203329", // Finish Sal Para Lavavajillas Doypack 1kg
    "7798062540284": "7799155000876", // Saborizada Levite Pomelo 2.25lt
    "7798062540291": "7799155000340", // Saborizada Levite Naranja 2.25lt
    "7790315000880": "7799155000333", // Saborizada Levite Manzana 2.25lt
    "7501064106859": "7792798003716", // Cerveza Rubia 710ml Corona
    "5000267023601": "5000267125046" // Whisky Johnnie Walker Black Label 1000ml
  }
};
