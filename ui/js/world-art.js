const RingmasterWorld = {
  "countries": [
    { "code": "US", "name": "United States", "region": "North America", "pop": 333 },
    { "code": "CA", "name": "Canada", "region": "North America", "pop": 40 },
    { "code": "MX", "name": "Mexico", "region": "North America", "pop": 129 },
    { "code": "BR", "name": "Brazil", "region": "South America", "pop": 203 },
    { "code": "AR", "name": "Argentina", "region": "South America", "pop": 46 },
    { "code": "GB", "name": "United Kingdom", "region": "Europe", "pop": 68 },
    { "code": "DE", "name": "Germany", "region": "Europe", "pop": 84 },
    { "code": "FR", "name": "France", "region": "Europe", "pop": 65 },
    { "code": "ES", "name": "Spain", "region": "Europe", "pop": 48 },
    { "code": "IT", "name": "Italy", "region": "Europe", "pop": 59 },
    { "code": "JP", "name": "Japan", "region": "Asia", "pop": 124 },
    { "code": "KR", "name": "South Korea", "region": "Asia", "pop": 52 },
    { "code": "CN", "name": "China", "region": "Asia", "pop": 1410 },
    { "code": "IN", "name": "India", "region": "Asia", "pop": 1430 },
    { "code": "AU", "name": "Australia", "region": "Oceania", "pop": 27 },
    { "code": "NZ", "name": "New Zealand", "region": "Oceania", "pop": 5 },
    { "code": "ZA", "name": "South Africa", "region": "Africa", "pop": 62 },
    { "code": "EG", "name": "Egypt", "region": "Africa", "pop": 112 },
    { "code": "NG", "name": "Nigeria", "region": "Africa", "pop": 227 },
    { "code": "AE", "name": "United Arab Emirates", "region": "Middle East", "pop": 10 }
  ],
  "promotions": [
    {
      "country": "US",
      "name": "Beacon State Championship",
      "event": "Signal at Sea",
      "weekly": "Friday Beacon",
      "logo": "promotions/us.webp",
      "poster": "ppv/us.webp"
    },
    {
      "country": "JP",
      "name": "Kodō Strong Pro",
      "event": "The Bell Splinters",
      "weekly": "Pulse of the Ring",
      "logo": "promotions/jp.webp",
      "poster": "ppv/jp.webp"
    },
    {
      "country": "MX",
      "name": "Lucha Obsidiana",
      "event": "Sol de Medianoche",
      "weekly": "Viernes de Obsidiana",
      "logo": "promotions/mx.webp",
      "poster": "ppv/mx.webp"
    },
    {
      "country": "GB",
      "name": "Black Hour Wrestling",
      "event": "The Thirteenth Chime",
      "weekly": "The Hour Book",
      "logo": "promotions/gb.webp",
      "poster": "ppv/gb.webp"
    },
    {
      "country": "CA",
      "name": "Northern Divide Ring",
      "event": "Break the Icefield",
      "weekly": "Divide Live",
      "logo": "promotions/ca.webp",
      "poster": "ppv/ca.webp"
    },
    {
      "country": "DE",
      "name": "Westfalen Pro-Kampf",
      "event": "Glutkrone",
      "weekly": "Revier am Ring",
      "logo": "promotions/de.webp",
      "poster": "ppv/de.webp"
    },
    {
      "country": "BR",
      "name": "Maré Alta Luta Livre",
      "event": "A Grande Onda",
      "weekly": "Maré de Sexta",
      "logo": "promotions/br.webp",
      "poster": "ppv/br.webp"
    },
    {
      "country": "AR",
      "name": "Cuadrilátero Austral",
      "event": "La Noche Polar",
      "weekly": "Martes Austral",
      "logo": "promotions/ar.webp",
      "poster": "ppv/ar.webp"
    },
    {
      "country": "FR",
      "name": "Catch Cardinal",
      "event": "La Nuit des Colosses",
      "weekly": "Samedi Cardinal",
      "logo": "promotions/fr.webp",
      "poster": "ppv/fr.webp"
    },
    {
      "country": "ES",
      "name": "Lucha Levante",
      "event": "Fuego y Sal",
      "weekly": "Levante en Vivo",
      "logo": "promotions/es.webp",
      "poster": "ppv/es.webp"
    },
    {
      "country": "IT",
      "name": "Lega Corona di Ferro",
      "event": "Corona Contesa",
      "weekly": "Il Giovedì di Ferro",
      "logo": "promotions/it.webp",
      "poster": "ppv/it.webp"
    },
    {
      "country": "KR",
      "name": "Dokkaebi Ring Union",
      "event": "The Goblin King’s Ball",
      "weekly": "Dokkaebi Friday",
      "logo": "promotions/kr.webp",
      "poster": "ppv/kr.webp"
    },
    {
      "country": "CN",
      "name": "Nine Rivers Wrestling",
      "event": "The Red Lantern War",
      "weekly": "River Night",
      "logo": "promotions/cn.webp",
      "poster": "ppv/cn.webp"
    },
    {
      "country": "IN",
      "name": "Monsoon Mat League",
      "event": "Thunder Season",
      "weekly": "Monsoon Monday",
      "logo": "promotions/in.webp",
      "poster": "ppv/in.webp"
    },
    {
      "country": "AU",
      "name": "Red Centre Wrestling",
      "event": "The Long Dry",
      "weekly": "Red Dirt Live",
      "logo": "promotions/au.webp",
      "poster": "ppv/au.webp"
    },
    {
      "country": "NZ",
      "name": "Long Cloud Wrestling",
      "event": "Shaky Ground",
      "weekly": "Cloudbreak Live",
      "logo": "promotions/nz.webp",
      "poster": "ppv/nz.webp"
    },
    {
      "country": "ZA",
      "name": "Highveld Storm Wrestling",
      "event": "Lightning Over the Veld",
      "weekly": "Highveld Live",
      "logo": "promotions/za.webp",
      "poster": "ppv/za.webp"
    },
    {
      "country": "EG",
      "name": "Black Sand Wrestling",
      "event": "The Last Pylon",
      "weekly": "Black Sand Nights",
      "logo": "promotions/eg.webp",
      "poster": "ppv/eg.webp"
    },
    {
      "country": "NG",
      "name": "Lagoon City Wrestling",
      "event": "Crown of the Lagoon",
      "weekly": "Lagoon Live",
      "logo": "promotions/ng.webp",
      "poster": "ppv/ng.webp"
    },
    {
      "country": "AE",
      "name": "Golden Dune Wrestling",
      "event": "Mirage at Midnight",
      "weekly": "Dune Light",
      "logo": "promotions/ae.webp",
      "poster": "ppv/ae.webp"
    }
  ],
  "arenas": [
    {
      "id": "school",
      "name": "Training school",
      "image": "arenas/school.webp"
    },
    {
      "id": "hall",
      "name": "Community hall",
      "image": "arenas/hall.webp"
    },
    {
      "id": "fieldhouse",
      "name": "Regional fieldhouse",
      "image": "arenas/fieldhouse.webp"
    },
    {
      "id": "theatre",
      "name": "Civic theatre",
      "image": "arenas/theatre.webp"
    },
    {
      "id": "arena",
      "name": "Broadcast arena",
      "image": "arenas/arena.webp"
    },
    {
      "id": "stadium",
      "name": "National stadium",
      "image": "arenas/stadium.webp"
    }
  ]
};
