// Name to gender mapping for common Brazilian and English names
const maleNames = new Set([
  // Brazilian male names
  "luca", "leo", "daniel", "lucas", "pedro", "joao", "matheus", "gustavo", "bruno", "rafael",
  "thiago", "andre", "carlos", "marcos", "paulo", "ricardo", "rodrigo", "felipe", "gabriel", "henrique",
  "eduardo", "fernando", "fabio", "sergio", "leonardo", "caio", "victor", "vitor", "diego", "igor",
  // English male names  
  "john", "james", "michael", "david", "chris", "matthew", "andrew", "joshua", "william", "ryan",
  "alex", "jack", "tom", "thomas", "robert", "steven", "mark", "paul", "peter", "eric"
]);

const femaleNames = new Set([
  // Brazilian female names
  "ana", "sofia", "maria", "julia", "isabela", "carolina", "amanda", "camila", "fernanda", "gabriela",
  "leticia", "mariana", "patricia", "beatriz", "bruna", "larissa", "natalia", "raquel", "renata", "sandra",
  "tatiana", "vanessa", "paula", "lucia", "carla", "daniela", "jessica", "bianca", "aline", "priscila",
  // English female names
  "emma", "olivia", "sophia", "isabella", "emily", "elizabeth", "sarah", "jessica", "ashley", "jennifer",
  "amanda", "stephanie", "nicole", "michelle", "rachel", "katherine", "lauren", "anna", "lisa", "mary"
]);

export function inferGenderFromName(name: string): "Male" | "Female" | "Unknown" {
  const firstName = name.split(" ")[0].toLowerCase().trim();
  
  if (maleNames.has(firstName)) {
    return "Male";
  }
  
  if (femaleNames.has(firstName)) {
    return "Female";
  }
  
  // Heuristics for Brazilian names
  if (firstName.endsWith("o") || firstName.endsWith("os")) {
    return "Male";
  }
  
  if (firstName.endsWith("a") || firstName.endsWith("ia") || firstName.endsWith("ela")) {
    return "Female";
  }
  
  return "Unknown";
}

export function getGenderPromptAddition(gender: string): string {
  switch (gender) {
    case "Male":
      return "male person, masculine features";
    case "Female":
      return "female person, feminine features";
    default:
      return "person";
  }
}
