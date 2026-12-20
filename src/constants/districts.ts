/** The 64 districts of Bangladesh, grouped by division. */
export const DISTRICTS = [
  // Barishal
  "Barguna", "Barishal", "Bhola", "Jhalokathi", "Patuakhali", "Pirojpur",
  // Chattogram
  "Bandarban", "Brahmanbaria", "Chandpur", "Chattogram", "Cox's Bazar", "Cumilla",
  "Feni", "Khagrachhari", "Lakshmipur", "Noakhali", "Rangamati",
  // Dhaka
  "Dhaka", "Faridpur", "Gazipur", "Gopalganj", "Kishoreganj", "Madaripur", "Manikganj",
  "Munshiganj", "Narayanganj", "Narsingdi", "Rajbari", "Shariatpur", "Tangail",
  // Khulna
  "Bagerhat", "Chuadanga", "Jashore", "Jhenaidah", "Khulna", "Kushtia", "Magura",
  "Meherpur", "Narail", "Satkhira",
  // Mymensingh
  "Jamalpur", "Mymensingh", "Netrokona", "Sherpur",
  // Rajshahi
  "Bogura", "Chapainawabganj", "Joypurhat", "Naogaon", "Natore", "Pabna", "Rajshahi", "Sirajganj",
  // Rangpur
  "Dinajpur", "Gaibandha", "Kurigram", "Lalmonirhat", "Nilphamari", "Panchagarh", "Rangpur", "Thakurgaon",
  // Sylhet
  "Habiganj", "Moulvibazar", "Sunamganj", "Sylhet",
] as const;

export type District = (typeof DISTRICTS)[number];
