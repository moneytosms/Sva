// Generated from fixtures/showcase/data.json by fixtures/showcase/generate_prescription.py.
export const showcase = {
  "clinic": "Fictional Lantern Clinic",
  "clinician": "Dr. Demo Lantern",
  "timeZone": "Asia/Kolkata",
  "profiles": {
    "ammachi": {
      "id": "00000000-0000-4000-8000-000000194001",
      "displayName": "Ammachi",
      "relation": "Mother",
      "locale": "ml-IN",
      "email": "ammachi@example.test",
      "phone": "+919000000001",
      "segmentId": "00000000-0000-4000-8000-000000194011",
      "prescription": [
        {
          "id": "00000000-0000-4000-8000-000000194021",
          "name": "Metformin",
          "strength": "500",
          "meal": "breakfast"
        },
        {
          "id": "00000000-0000-4000-8000-000000194022",
          "name": "Fictional Lantern A",
          "strength": "10",
          "meal": "lunch"
        },
        {
          "id": "00000000-0000-4000-8000-000000194023",
          "name": "Fictional Lantern B",
          "strength": "20",
          "meal": "dinner"
        }
      ],
      "followUpId": "00000000-0000-4000-8000-000000194031",
      "readingId": "018d1940-0000-7000-8000-000000194041",
      "documentId": "018d1940-0000-7000-8000-000000194051",
      "bloodGroup": "O+",
      "allergies": "Fictional pollen allergy",
      "conditions": "Synthetic diabetes record"
    },
    "priya": {
      "id": "00000000-0000-4000-8000-000000194002",
      "displayName": "Priya",
      "relation": "Family",
      "locale": "hi-IN",
      "segmentId": "00000000-0000-4000-8000-000000194012",
      "prescription": [
        {
          "id": "00000000-0000-4000-8000-000000194024",
          "name": "Fictional Demo Tablet",
          "strength": "100",
          "meal": "breakfast"
        }
      ],
      "symptomId": "018d1940-0000-7000-8000-000000194042",
      "symptom": "आज सुबह से हल्का सिरदर्द।"
    }
  },
  "accounts": {
    "arjun": {
      "name": "Arjun",
      "email": "arjun@example.test",
      "phone": "+919000000002"
    },
    "rahul": {
      "name": "Rahul",
      "email": "rahul@example.test",
      "phone": "+919000000003",
      "bloodGroup": "O+",
      "district": "ernakulam"
    }
  }
} as const;
