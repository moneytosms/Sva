export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const BLOOD_COMPONENTS = ["whole_blood", "red_cells", "platelets", "plasma"] as const;
export type BloodComponent = (typeof BLOOD_COMPONENTS)[number];

export const KERALA_DISTRICTS = [
  { code: "thiruvananthapuram", name: "Thiruvananthapuram" },
  { code: "kollam", name: "Kollam" },
  { code: "pathanamthitta", name: "Pathanamthitta" },
  { code: "alappuzha", name: "Alappuzha" },
  { code: "kottayam", name: "Kottayam" },
  { code: "idukki", name: "Idukki" },
  { code: "ernakulam", name: "Ernakulam" },
  { code: "thrissur", name: "Thrissur" },
  { code: "palakkad", name: "Palakkad" },
  { code: "malappuram", name: "Malappuram" },
  { code: "kozhikode", name: "Kozhikode" },
  { code: "wayanad", name: "Wayanad" },
  { code: "kannur", name: "Kannur" },
  { code: "kasaragod", name: "Kasaragod" },
] as const;
export type KeralaDistrict = (typeof KERALA_DISTRICTS)[number];
export type DistrictCode = KeralaDistrict["code"];
