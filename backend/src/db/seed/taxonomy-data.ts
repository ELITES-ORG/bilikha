/**
 * The nine creative domains of RA 11904 (Philippine Creative Industries
 * Development Act), and the crafts Bilikha lists under each. The domains are
 * the law's; the crafts are ours, and each names what a person does (ADR 0064).
 *
 * Slugs are permanent public identifiers. Labels may be edited freely; a slug
 * must never change once creative profiles reference it.
 */
export interface SeedDomain {
  slug: string;
  name: string;
  subdomains: { slug: string; name: string; singularName: string }[];
}

export const CREATIVE_DOMAINS: SeedDomain[] = [
  {
    slug: 'audiovisual-media',
    name: 'Audiovisual Media',
    subdomains: [
      { slug: 'filmmakers', name: 'Filmmakers', singularName: 'Filmmaker' },
      { slug: 'videographers', name: 'Videographers', singularName: 'Videographer' },
      { slug: 'video-editors', name: 'Video Editors', singularName: 'Video Editor' },
      { slug: 'drone-operators', name: 'Drone Operators', singularName: 'Drone Operator' },
      { slug: 'animators', name: 'Animators', singularName: 'Animator' },
      { slug: 'scriptwriters', name: 'Scriptwriters', singularName: 'Scriptwriter' },
      { slug: 'music-composers', name: 'Composers and Songwriters', singularName: 'Composer or Songwriter' },
      { slug: 'music-producers', name: 'Music Producers', singularName: 'Music Producer' },
      { slug: 'sound-engineers', name: 'Sound Engineers', singularName: 'Sound Engineer' },
      { slug: 'voiceover-artists', name: 'Voiceover Artists', singularName: 'Voiceover Artist' },
      { slug: 'podcasts', name: 'Podcasters', singularName: 'Podcaster' },
      { slug: 'vloggers', name: 'Vloggers and Content Creators', singularName: 'Vlogger or Content Creator' },
      { slug: 'radio-tv-hosts', name: 'Radio and TV Hosts', singularName: 'Radio and TV Host' },
      { slug: 'radio-tv-producers', name: 'Radio and TV Producers', singularName: 'Radio and TV Producer' },
      { slug: 'news-anchors-reporters', name: 'News Anchors and Reporters', singularName: 'News Anchor or Reporter' },
    ],
  },
  {
    slug: 'digital-interactive-media',
    name: 'Digital Interactive Media',
    subdomains: [
      { slug: 'website-developers', name: 'Website Developers', singularName: 'Website Developer' },
      { slug: 'mobile-app-developers', name: 'Mobile App Developers', singularName: 'Mobile App Developer' },
      { slug: 'software-developers', name: 'Software Developers', singularName: 'Software Developer' },
      { slug: 'ui-ux-designers', name: 'UI/UX Designers', singularName: 'UI/UX Designer' },
      { slug: 'game-developers', name: 'Game Developers', singularName: 'Game Developer' },
      { slug: 'video-game-designers', name: 'Game Designers', singularName: 'Game Designer' },
      { slug: 'three-d-artists', name: '3D Artists', singularName: '3D Artist' },
      { slug: 'virtual-reality-creators', name: 'AR and VR Creators', singularName: 'AR and VR Creator' },
    ],
  },
  {
    slug: 'creative-services',
    name: 'Creative Services',
    subdomains: [
      { slug: 'graphic-designers', name: 'Graphic Designers', singularName: 'Graphic Designer' },
      { slug: 'advertising-creatives', name: 'Advertising Creatives', singularName: 'Advertising Creative' },
      { slug: 'marketing-professionals', name: 'Marketing Professionals', singularName: 'Marketing Professional' },
      { slug: 'social-media-managers', name: 'Social Media Managers', singularName: 'Social Media Manager' },
      { slug: 'copywriters', name: 'Copywriters', singularName: 'Copywriter' },
      { slug: 'event-planners-coordinators', name: 'Event Planners and Coordinators', singularName: 'Event Planner or Coordinator' },
      { slug: 'event-hosts-emcees', name: 'Event Hosts and Emcees', singularName: 'Event Host or Emcee' },
      { slug: 'event-stylists-decorators', name: 'Event Stylists and Decorators', singularName: 'Event Stylist or Decorator' },
      { slug: 'hair-makeup-artists', name: 'Hair and Makeup Artists', singularName: 'Hair and Makeup Artist' },
      { slug: 'lights-sound-providers', name: 'Lights and Sound Providers', singularName: 'Lights and Sound Provider' },
    ],
  },
  {
    slug: 'design',
    name: 'Design',
    subdomains: [
      { slug: 'architects', name: 'Architects', singularName: 'Architect' },
      { slug: 'urban-landscape-artists', name: 'Landscape and Garden Artists', singularName: 'Landscape and Garden Artist' },
      { slug: 'interior-spatial-planners', name: 'Interior and Spatial Planners', singularName: 'Interior and Spatial Planner' },
      { slug: 'product-designers', name: 'Product Designers', singularName: 'Product Designer' },
      { slug: 'fashion-designers', name: 'Fashion Designers', singularName: 'Fashion Designer' },
      { slug: 'dressmakers-tailors', name: 'Dressmakers and Tailors', singularName: 'Dressmaker or Tailor' },
      { slug: 't-shirt-print-designers', name: 'T-shirt and Print Designers', singularName: 'T-shirt and Print Designer' },
      { slug: 'sign-makers', name: 'Sign Makers', singularName: 'Sign Maker' },
      { slug: 'accessory-makers', name: 'Accessory Makers', singularName: 'Accessory Maker' },
      { slug: 'jewelry-artisans', name: 'Jewelry Makers', singularName: 'Jewelry Maker' },
      { slug: 'furniture-makers', name: 'Furniture Makers', singularName: 'Furniture Maker' },
      { slug: 'toy-makers', name: 'Toy Makers', singularName: 'Toy Maker' },
    ],
  },
  {
    slug: 'publishing-print-media',
    name: 'Publishing and Print Media',
    subdomains: [
      { slug: 'authors', name: 'Authors and Writers', singularName: 'Author or Writer' },
      { slug: 'print-journalists', name: 'Journalists', singularName: 'Journalist' },
      { slug: 'editorial-writers-columnists', name: 'Editorial Writers and Columnists', singularName: 'Editorial Writer or Columnist' },
      { slug: 'comic-artists-publishers', name: 'Comic Artists and Cartoonists', singularName: 'Comic Artist or Cartoonist' },
      { slug: 'editors-proofreaders', name: 'Editors and Proofreaders', singularName: 'Editor or Proofreader' },
      { slug: 'layout-artists', name: 'Layout Artists', singularName: 'Layout Artist' },
      { slug: 'translators', name: 'Translators', singularName: 'Translator' },
    ],
  },
  {
    slug: 'performing-arts',
    name: 'Performing Arts',
    subdomains: [
      { slug: 'singers', name: 'Singers', singularName: 'Singer' },
      { slug: 'bands', name: 'Bands', singularName: 'Band' },
      { slug: 'musicians', name: 'Musicians', singularName: 'Musician' },
      { slug: 'disc-jockeys', name: 'DJs', singularName: 'DJ' },
      { slug: 'actors', name: 'Actors', singularName: 'Actor' },
      { slug: 'comedians', name: 'Comedians', singularName: 'Comedian' },
      { slug: 'dancers-dance-troupes', name: 'Dancers and Dance Troupes', singularName: 'Dancer or Dance Troupe' },
      { slug: 'dance-choreographers', name: 'Choreographers', singularName: 'Choreographer' },
      { slug: 'theater-directors', name: 'Theater Directors', singularName: 'Theater Director' },
      { slug: 'choir-directors-trainers', name: 'Choir Directors and Trainers', singularName: 'Choir Director or Trainer' },
      { slug: 'spoken-word-poets', name: 'Spoken Word Poets', singularName: 'Spoken Word Poet' },
      { slug: 'circus-performers', name: 'Magicians and Circus Performers', singularName: 'Magician or Circus Performer' },
    ],
  },
  {
    slug: 'visual-arts',
    name: 'Visual Arts',
    subdomains: [
      { slug: 'photographers', name: 'Photographers', singularName: 'Photographer' },
      { slug: 'painters', name: 'Painters', singularName: 'Painter' },
      { slug: 'illustrators', name: 'Illustrators', singularName: 'Illustrator' },
      { slug: 'digital-artists', name: 'Digital Artists', singularName: 'Digital Artist' },
      { slug: 'muralists', name: 'Muralists', singularName: 'Muralist' },
      { slug: 'calligraphers-lettering-artists', name: 'Calligraphers and Lettering Artists', singularName: 'Calligrapher or Lettering Artist' },
      { slug: 'sculptors', name: 'Sculptors', singularName: 'Sculptor' },
      { slug: 'tattoo-artists', name: 'Tattoo Artists', singularName: 'Tattoo Artist' },
      { slug: 'multimedia-artists', name: 'Multimedia Artists', singularName: 'Multimedia Artist' },
      { slug: 'collage-artists', name: 'Collage and Mixed Media Artists', singularName: 'Collage or Mixed Media Artist' },
    ],
  },
  {
    slug: 'traditional-cultural-expressions',
    name: 'Traditional and Cultural Expressions',
    subdomains: [
      { slug: 'weavers', name: 'Weavers', singularName: 'Weaver' },
      { slug: 'woodcarvers', name: 'Woodcarvers', singularName: 'Woodcarver' },
      { slug: 'potters', name: 'Potters', singularName: 'Potter' },
      { slug: 'basket-mat-makers', name: 'Basket and Mat Makers', singularName: 'Basket or Mat Maker' },
      { slug: 'native-delicacy-makers', name: 'Native Delicacy Makers', singularName: 'Native Delicacy Maker' },
      { slug: 'folk-musicians', name: 'Folk Musicians', singularName: 'Folk Musician' },
      { slug: 'folk-dancers', name: 'Folk Dancers', singularName: 'Folk Dancer' },
      { slug: 'traditional-craftsmen', name: 'Traditional Craftspeople', singularName: 'Traditional Craftsperson' },
      { slug: 'indigenous-craft-artisans', name: 'Artisans of Indigenous Crafts', singularName: 'Artisan of Indigenous Crafts' },
      { slug: 'cultural-event-organizers', name: 'Cultural Event Organizers', singularName: 'Cultural Event Organizer' },
    ],
  },
  {
    slug: 'cultural-sites',
    name: 'Cultural Sites',
    subdomains: [
      { slug: 'tour-guides', name: 'Tour Guides', singularName: 'Tour Guide' },
      { slug: 'heritage-researchers', name: 'Heritage Researchers', singularName: 'Heritage Researcher' },
      { slug: 'art-restorers', name: 'Art Restorers', singularName: 'Art Restorer' },
      { slug: 'museum-curators', name: 'Museum Curators', singularName: 'Museum Curator' },
      { slug: 'event-curators', name: 'Exhibit Curators', singularName: 'Exhibit Curator' },
      { slug: 'archeologists', name: 'Archeologists', singularName: 'Archeologist' },
      { slug: 'librarians', name: 'Librarians', singularName: 'Librarian' },
    ],
  },
];

/**
 * The eight municipalities of Biliran. Naval is the provincial capital.
 * PSGC codes are intentionally omitted rather than guessed; populate them from
 * the official PSA listing before any external data exchange.
 */
export const MUNICIPALITIES = [
  { slug: 'almeria', name: 'Almeria' },
  { slug: 'biliran', name: 'Biliran' },
  { slug: 'cabucgayan', name: 'Cabucgayan' },
  { slug: 'caibiran', name: 'Caibiran' },
  { slug: 'culaba', name: 'Culaba' },
  { slug: 'kawayan', name: 'Kawayan' },
  { slug: 'maripipi', name: 'Maripipi' },
  { slug: 'naval', name: 'Naval' },
];
