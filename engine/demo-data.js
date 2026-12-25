// The fictional organisations and starting documents from the README's demo story.
export const DEMO_HAVE = ["passport", "offer_letter"];
export const DEMO_GOAL = "phone_plan";
export const DEMO_ORGANISATIONS = [
  {
    organisation: "bank",
    name: "Bank",
    services: [{
      id: "open_account",
      name: "Open a bank account",
      needs: ["passport", "proof_of_address"],
      gives: ["bank_account"],
      exceptions: [{
        replaces: "proof_of_address",
        accepts: "enrolment_letter",
        condition: "New students only",
      }],
    }],
  },
  {
    organisation: "landlord",
    name: "Landlord",
    services: [{
      id: "sign_lease",
      name: "Sign a lease",
      needs: ["passport", "bank_account"],
      gives: ["lease", "proof_of_address"],
    }],
  },
  {
    organisation: "phone_company",
    name: "Phone company",
    services: [{
      id: "start_plan",
      name: "Start a phone plan",
      needs: ["bank_account", "proof_of_address"],
      gives: ["phone_plan", "phone_bill", "proof_of_address"],
    }],
  },
  {
    organisation: "university",
    name: "University",
    services: [{
      id: "enrol",
      name: "Enrol",
      needs: ["passport", "offer_letter"],
      gives: ["enrolment_letter"],
    }],
  },
];
