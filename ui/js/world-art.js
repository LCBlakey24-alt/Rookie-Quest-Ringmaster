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
      "name": "American Wrestling Union",
      "short": "AWU",
      "event": "No Safe Harbor",
      "weekly": "AWU Uproar",
      "logo": "promotions/us.webp"
    },
    {
      "country": "JP",
      "name": "Japan Ring Wrestling",
      "short": "JRW",
      "event": "Final Bell",
      "weekly": "JRW Zenkai",
      "logo": "promotions/jp.webp"
    },
    {
      "country": "MX",
      "name": "Lucha Nacional Mexicana",
      "short": "LNM",
      "event": "Sol de Medianoche",
      "weekly": "LNM En Llamas",
      "logo": "promotions/mx.webp"
    },
    {
      "country": "GB",
      "name": "Royal British Wrestling",
      "short": "RBW",
      "event": "Time’s Up",
      "weekly": "RBW Ruckus",
      "logo": "promotions/gb.webp"
    },
    {
      "country": "CA",
      "name": "Dominion Wrestling League",
      "short": "DWL",
      "event": "Icebreaker",
      "weekly": "DWL Breakaway",
      "logo": "promotions/ca.webp"
    },
    {
      "country": "DE",
      "name": "Deutsche Catch Liga",
      "short": "DCL",
      "event": "Feuertaufe",
      "weekly": "DCL Vollgas",
      "logo": "promotions/de.webp"
    },
    {
      "country": "BR",
      "name": "Força Brasil Wrestling",
      "short": "FBW",
      "event": "Onda de Choque",
      "weekly": "FBW Pancada",
      "logo": "promotions/br.webp"
    },
    {
      "country": "AR",
      "name": "Unión Argentina de Catch",
      "short": "UAC",
      "event": "Bajo Cero",
      "weekly": "UAC Furia",
      "logo": "promotions/ar.webp"
    },
    {
      "country": "FR",
      "name": "Alliance Catch France",
      "short": "ACF",
      "event": "La Nuit des Colosses",
      "weekly": "ACF Choc",
      "logo": "promotions/fr.webp"
    },
    {
      "country": "ES",
      "name": "Liga Española de Wrestling",
      "short": "LEW",
      "event": "Todo Arde",
      "weekly": "LEW Sin Frenos",
      "logo": "promotions/es.webp"
    },
    {
      "country": "IT",
      "name": "Lega Wrestling Italia",
      "short": "LWI",
      "event": "Re per una Notte",
      "weekly": "LWI Scontro",
      "logo": "promotions/it.webp"
    },
    {
      "country": "KR",
      "name": "Korea Wrestling Stars",
      "short": "KWS",
      "event": "Night of the Goblin",
      "weekly": "KWS Overload",
      "logo": "promotions/kr.webp"
    },
    {
      "country": "CN",
      "name": "China Wrestling Union",
      "short": "CWU",
      "event": "Red Lantern War",
      "weekly": "CWU Firepower",
      "logo": "promotions/cn.webp"
    },
    {
      "country": "IN",
      "name": "Bharat Pro Wrestling",
      "short": "BPW",
      "event": "Thunder Season",
      "weekly": "BPW Dhamaka",
      "logo": "promotions/in.webp"
    },
    {
      "country": "AU",
      "name": "Australian National Wrestling",
      "short": "ANW",
      "event": "Scorched Earth",
      "weekly": "ANW Full Bore",
      "logo": "promotions/au.webp"
    },
    {
      "country": "NZ",
      "name": "Tasman Pro Wrestling",
      "short": "TPW",
      "event": "Fault Line",
      "weekly": "TPW Haymaker",
      "logo": "promotions/nz.webp"
    },
    {
      "country": "ZA",
      "name": "South Africa Wrestling Union",
      "short": "SAWU",
      "event": "Lightning Strike",
      "weekly": "SAWU Throwdown",
      "logo": "promotions/za.webp"
    },
    {
      "country": "EG",
      "name": "Egypt Wrestling League",
      "short": "EWL",
      "event": "Fall of the Pharaohs",
      "weekly": "EWL Crossfire",
      "logo": "promotions/eg.webp"
    },
    {
      "country": "NG",
      "name": "Lagos Wrestling Entertainment",
      "short": "LWE",
      "event": "Crown of Lagos",
      "weekly": "LWE Wahala",
      "logo": "promotions/ng.webp"
    },
    {
      "country": "AE",
      "name": "Gulf Wrestling Alliance",
      "short": "GWA",
      "event": "City of Gold",
      "weekly": "GWA High Rise",
      "logo": "promotions/ae.webp"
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
