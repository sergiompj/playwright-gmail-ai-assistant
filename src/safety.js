const dangerousPatterns = [

];

function checkSafety(email) {
  const text = `${email.assunto}\n${email.corpo}\n${email.remetente}`;
  const matched = dangerousPatterns
    .filter((regex) => regex.test(text))
    .map((regex) => regex.toString());

  return {
    blocked: matched.length > 0,
    reasons: matched
  };
}

module.exports = { checkSafety };
