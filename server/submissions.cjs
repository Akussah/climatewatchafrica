const schemas = {
  contact: {
    required: ["name", "email", "subject", "message"],
    fields: { name: 120, email: 254, subject: 160, message: 4000 }
  },
  volunteer: {
    required: ["name", "email", "phone", "interest", "availability"],
    fields: { name: 120, email: 254, phone: 40, city: 120, interest: 80, availability: 80 },
    choices: {
      interest: ["Environmental education", "Climate advocacy", "Tree planting & restoration", "Community action", "Communications", "Other"],
      availability: ["A few hours a month", "A few hours a week", "Project-based", "Let's discuss"]
    }
  },
  membership: {
    required: ["name", "email", "phone", "interest"],
    fields: { name: 120, email: 254, phone: 40, city: 120, interest: 4000 }
  },
  partnership: {
    required: ["name", "email", "organization", "partnership", "message"],
    fields: { name: 120, email: 254, organization: 180, role: 120, partnership: 80, message: 4000 },
    choices: {
      partnership: ["Program collaboration", "Funding or sponsorship", "Education and training", "Community initiative", "Media and communications", "Other"]
    }
  },
  donation: {
    required: ["name", "email", "amount"],
    fields: { name: 120, email: 254, amount: 40, message: 4000 },
    choices: { amount: ["I'd like to discuss", "Under GHS 500", "GHS 500–2,000", "GHS 2,000+"] }
  },
  newsletter: {
    required: ["email", "consent"],
    fields: { name: 120, email: 254, consent: 3 }
  }
};

function validateSubmission(type, raw) {
  if (!Object.hasOwn(schemas, type) || !raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "Please check the form and try again." };
  }

  const schema = schemas[type];
  const payload = {};
  for (const [field, maximum] of Object.entries(schema.fields)) {
    if (typeof raw[field] !== "string") continue;
    const value = raw[field].trim();
    if (value.length > maximum) return { error: `Keep ${field.replace(/_/g, " ")} to ${maximum} characters or fewer.` };
    payload[field] = value;
  }

  payload.email = (payload.email || "").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
    return { error: "Enter a valid email address." };
  }

  const missing = schema.required.filter((field) => !payload[field]);
  if (missing.length) return { error: "Please complete all required fields." };

  for (const [field, options] of Object.entries(schema.choices || {})) {
    if (!options.includes(payload[field])) return { error: `Choose a valid ${field.replace(/_/g, " ")}.` };
  }
  if (type === "newsletter" && payload.consent !== "yes") {
    return { error: "Please confirm that you agree to receive Climate Watch Africa updates." };
  }
  if (payload.message && payload.message.length < 10) {
    return { error: "Please provide a little more detail (at least 10 characters)." };
  }

  return { payload };
}

module.exports = { validateSubmission };
