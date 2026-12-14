"""Part 5: phần lựa chọn của đề 13, 15, 16, 17, 18, 19 là ảnh -> gõ lại; đoạn văn đề 16 cũng là ảnh."""

def _o(*rows):
    return [dict(zip("ABCD", r.split("|"))) for r in rows]

P5_OPTIONS = {
    13: _o("get|cause|wish|make", "for|of|with|by", "more|other|all|these", "end|finish|departure|back",
           "afterwards|later|next|then", "divide|add|mix|share", "every|both|any|each",
           "nervous|fearful|afraid|frightening", "damage|crime|mistake|fault", "amounts|accounts|numbers|totals"),
    15: _o("in|of|to|at", "How|What|Why|Which", "lasted|spent|took|finished", "remained|set|controlled|kept",
           "prevent|miss|escape|avoid", "catch|realise|dream|feel", "waste|injure|damage|upset",
           "involving|adding|including|consisting", "yet|already|ever|still", "by|after|until|on"),
    16: _o("found|took|went|gave", "doing|making|setting|using", "where|who|which|what",
           "yourself|himself|themselves|itself", "quickly|immediately|fast|early", "place|site|location|district",
           "To|At|For|By", "industry|company|trade|firm", "developed|happened|appeared|displayed",
           "prove|explain|direct|advise"),
    17: _o("by|at|to|in", "pours|falls|sinks|lowers", "as|that|when|than", "any|no|some|little",
           "totally|exactly|actually|finally", "have|make|get|take", "those|these|them|they",
           "fail|lose|miss|lack", "case|turn|fact|time", "arriving|attracting|approaching|arranging"),
    18: _o("announced|promoted|considered|convinced", "approach|investigation|improvement|research",
           "discovered|invented|developed|inspired", "increased|divided|reduced|measured",
           "customs|habits|manners|procedures", "insist|agree|expect|mention"),
    19: _o("leave|set|give|put", "taking|completing|spending|filling", "benefits|interests|favours|uses",
           "character|mood|condition|mind", "connected|joined|compared|attached", "depends|calls|lacks|requires"),
}

# Đề 16 "Birth of the Movies": đoạn văn là ảnh -> gõ lại. {{0:were}} là câu ví dụ.
P5_16_TITLE = "Birth of the Movies"
P5_16_TEXT = (
    "Did you know that cinema is more than 100 years old? Moving pictures {{0:were}} invented by the brothers "
    "Louis and Auguste Lumière. The first showing of a moving picture or ‘movie’ {{1}} place in a cinema in "
    "Paris on 28th December 1895. On that day, the Lumière brothers showed movies {{2}} their newly-invented "
    "machine, called the Cinematographe. The audience saw a funny film in {{3}} a gardener spilt a lot of water "
    "on {{4}} by accident. Everyone really loved it!\n\n"
    "Cinema very {{5}} became popular all over the world. In 1907 the first film studios were built in a {{6}} "
    "of Los Angeles called Hollywood. {{7}} the 1920s, Hollywood had become the centre of the world film {{8}}.\n\n"
    "To begin with, the movies had no sound. Words {{9}} on the screen from time to time to {{10}} the story."
)

# Câu ví dụ (0) trong đoạn văn: điền sẵn
P5_EXAMPLE_WORD = {16: "were", 17: "known"}
