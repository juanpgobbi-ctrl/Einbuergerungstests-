"""German + English explanations ("x") for the 160 state questions.

Each state has the same ten question types in the official catalogue, so the
explanation is built from a template plus a few state facts written by hand.
"""

STATES = {
    "BW": ("Baden-Württemberg", "Baden-Württemberg"),
    "BY": ("Bayern", "Bavaria"),
    "BE": ("Berlin", "Berlin"),
    "BB": ("Brandenburg", "Brandenburg"),
    "HB": ("Bremen", "Bremen"),
    "HH": ("Hamburg", "Hamburg"),
    "HE": ("Hessen", "Hesse"),
    "MV": ("Mecklenburg-Vorpommern", "Mecklenburg-Western Pomerania"),
    "NI": ("Niedersachsen", "Lower Saxony"),
    "NW": ("Nordrhein-Westfalen", "North Rhine-Westphalia"),
    "RP": ("Rheinland-Pfalz", "Rhineland-Palatinate"),
    "SL": ("Saarland", "Saarland"),
    "SN": ("Sachsen", "Saxony"),
    "ST": ("Sachsen-Anhalt", "Saxony-Anhalt"),
    "SH": ("Schleswig-Holstein", "Schleswig-Holstein"),
    "TH": ("Thüringen", "Thuringia"),
}

ORDER = ["BW", "BY", "BE", "BB", "HB", "HH", "HE", "MV", "NI", "NW", "RP", "SL", "SN", "ST", "SH", "TH"]

# What the correct coat of arms shows.
ARMS = {
    "BW": ("drei schwarze Löwen auf goldenem Grund", "three black lions on a gold background"),
    "BY": ("weiß-blaue Rauten", "white and blue lozenges"),
    "BE": ("einen schwarzen Bären auf weißem Grund", "a black bear on a white background"),
    "BB": ("einen roten Adler auf weißem Grund", "a red eagle on a white background"),
    "HB": ("einen silbernen Schlüssel auf rotem Grund", "a silver key on a red background"),
    "HH": ("eine weiße Burg mit drei Türmen auf rotem Grund", "a white castle with three towers on a red background"),
    "HE": ("einen rot-weiß gestreiften Löwen auf blauem Grund", "a red-and-white striped lion on a blue background"),
    "MV": ("einen Stierkopf und einen roten Greif", "a bull's head and a red griffin"),
    "NI": ("ein weißes Pferd auf rotem Grund", "a white horse on a red background"),
    "NW": ("einen weißen Wellenbalken (Rhein), ein weißes Pferd und eine Rose", "a white wavy band (the Rhine), a white horse and a rose"),
    "RP": ("ein rotes Kreuz, ein weißes Rad und einen goldenen Löwen", "a red cross, a white wheel and a golden lion"),
    "SL": ("vier Felder mit Löwen, Kreuz und Adlern", "four quarters with lions, a cross and eagles"),
    "SN": ("schwarze und goldene Streifen mit einem grünen Rautenkranz", "black and gold stripes with a green crown of rue"),
    "ST": ("die sächsischen Streifen, einen Adler und einen schwarzen Bären auf einer Mauer", "the Saxon stripes, an eagle and a black bear on a wall"),
    "SH": ("zwei blaue Löwen und ein weißes Nesselblatt auf Rot", "two blue lions and a white nettle leaf on red"),
    "TH": ("einen rot-weiß gestreiften Löwen mit acht Sternen auf blauem Grund", "a red-and-white striped lion with eight stars on a blue background"),
}

# Where the state lies, for the map question.
WHERE = {
    "BW": ("im Südwesten Deutschlands", "in the south-west of Germany"),
    "BY": ("im Südosten; es ist das größte Bundesland", "in the south-east; it is the largest state"),
    "BE": ("im Osten, mitten in Brandenburg", "in the east, in the middle of Brandenburg"),
    "BB": ("im Osten und umschließt Berlin", "in the east and surrounds Berlin"),
    "HB": ("im Nordwesten, umgeben von Niedersachsen", "in the north-west, surrounded by Lower Saxony"),
    "HH": ("im Norden an der Elbe", "in the north on the river Elbe"),
    "HE": ("in der Mitte Deutschlands", "in the middle of Germany"),
    "MV": ("im Nordosten an der Ostsee", "in the north-east on the Baltic Sea"),
    "NI": ("im Nordwesten; es ist das zweitgrößte Bundesland", "in the north-west; it is the second-largest state"),
    "NW": ("im Westen an der Grenze zu den Niederlanden und Belgien", "in the west on the border with the Netherlands and Belgium"),
    "RP": ("im Westen, nördlich von Baden-Württemberg", "in the west, north of Baden-Württemberg"),
    "SL": ("im Südwesten an der Grenze zu Frankreich; es ist das kleinste Flächenland", "in the south-west on the French border; it is the smallest non-city state"),
    "SN": ("im Osten an der Grenze zu Polen und Tschechien", "in the east on the border with Poland and the Czech Republic"),
    "ST": ("im Osten zwischen Niedersachsen und Sachsen", "in the east between Lower Saxony and Saxony"),
    "SH": ("ganz im Norden zwischen Nordsee und Ostsee", "in the far north between the North Sea and the Baltic Sea"),
    "TH": ("in der Mitte Deutschlands, südlich von Sachsen-Anhalt", "in the middle of Germany, south of Saxony-Anhalt"),
}

CITY_STATES = {"BE", "HB", "HH"}


def explain(code, n, question, answers, c):
    """Return (x_de, x_en) for state question `code`-`n`."""
    de_name, en_name = STATES[code]
    ans = answers[c]
    q = question
    if n == 1 or q.startswith("Welches Wappen"):
        d, e = ARMS[code]
        return (f"Richtig ist Bild {c + 1}. Das Wappen von {de_name} zeigt {d}.",
                f"The correct answer is image {c + 1}. The coat of arms of {en_name} shows {e}.")
    if q.startswith("Welches Bundesland ist"):
        d, e = WHERE[code]
        return (f"Richtig ist {c + 1}. {de_name} liegt {d}.",
                f"The correct answer is {c + 1}. {en_name} lies {e}.")
    if q.startswith("Welches ist ein"):
        unit_de = "Stadtteil" if "Stadtteil" in q else "Bezirk" if "Bezirk" in q else "Landkreis"
        unit_en = {"Stadtteil": "district", "Bezirk": "borough", "Landkreis": "district (Landkreis)"}[unit_de]
        return (f"Richtig ist {ans}. Das ist ein {unit_de} in {de_name}. Die anderen Namen gehören zu anderen Regionen.",
                f"The correct answer is {ans}. It is a {unit_en} in {en_name}. The other names belong to other regions.")
    if "wie viele Jahre" in q:
        return (f"Richtig ist {ans}. Das Landesparlament von {de_name} wird alle {ans} Jahre gewählt.",
                f"The correct answer is {ans}. The state parliament of {en_name} is elected every {ans} years.")
    if q.startswith("Ab welchem Alter"):
        return (f"Richtig ist {ans}. In {de_name} darf man bei dieser Wahl ab {ans} Jahren wählen. Das Wahlalter ist nicht in allen Bundesländern gleich.",
                f"The correct answer is {ans}. In {en_name} you can vote in this election from the age of {ans}. The voting age is not the same in every state.")
    if q.startswith("Welche Farben"):
        return (f"Richtig ist {ans}. Das sind die Farben der Landesflagge von {de_name}.",
                f"The correct answer is {ans}. These are the colours of the state flag of {en_name}.")
    if "politische Themen informieren" in q:
        return (f"Richtig ist: {ans}. Diese Stelle informiert kostenlos und überparteilich über Politik in {de_name}.",
                f"The correct answer is: {ans}. This office provides free, non-partisan information about politics in {en_name}.")
    if "Landeshauptstadt" in q:
        return (f"Richtig ist {ans.rstrip('.')}. Dort sitzen der Landtag und die Landesregierung von {de_name}.",
                f"The correct answer is {ans.rstrip('.')}. The state parliament and government of {en_name} are based there.")
    if "Stadtstaat" in q:
        return (f"Richtig ist {ans}. Ein Stadtstaat ist zugleich Stadt und Bundesland. Die drei Stadtstaaten sind Berlin, Hamburg und Bremen.",
                f"The correct answer is {ans}. A city-state is both a city and a federal state. The three city-states are Berlin, Hamburg and Bremen.")
    if q.startswith("Wie nennt man"):
        return (f"Richtig ist: {ans}. So heißt die Person, die die Landesregierung von {de_name} leitet.",
                f"The correct answer is: {ans}. That is the title of the head of the government of {en_name}.")
    if "nicht?" in q:
        role_de = "Senatorin/keinen Senator" if code in CITY_STATES else "Ministerin/keinen Minister"
        role_en = "senator" if code in CITY_STATES else "minister"
        return (f"Richtig ist: {ans}. Außenpolitik ist Aufgabe des Bundes. Deshalb hat {de_name} keine {role_de} für Außenpolitik.",
                f"The correct answer is: {ans}. Foreign policy is a federal matter, so {en_name} has no {role_en} for foreign affairs.")
    raise ValueError(f"no template for {code}-{n}: {q}")
