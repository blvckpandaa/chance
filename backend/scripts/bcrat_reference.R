# Fills expected_5yr / expected_lifetime in risk/tests/bcrat_reference.csv using the
# CRAN package BCRA (the NCI Breast Cancer Risk Assessment Tool implementation).
#
#   install.packages("BCRA")
#   Rscript scripts/bcrat_reference.R          (run from backend/)

library(BCRA)

path <- "risk/tests/bcrat_reference.csv"
lines <- readLines(path)
comments <- lines[grepl("^#", lines)]
ref <- read.csv(text = lines[!grepl("^#", lines)], stringsAsFactors = FALSE)

risk_to <- function(t2) {
  d <- data.frame(
    ID = seq_len(nrow(ref)), T1 = ref$T1, T2 = pmin(t2(ref$T1), 90),
    N_Biop = ref$N_Biop, HypPlas = ref$HypPlas, AgeMen = ref$AgeMen,
    Age1st = ref$Age1st, N_Rels = ref$N_Rels, Race = 1
  )
  round(absolute.risk(d), 1)
}

ref$expected_5yr <- risk_to(function(t1) t1 + 5)
ref$expected_lifetime <- risk_to(function(t1) rep(90, length(t1)))

body <- capture.output(write.csv(ref, row.names = FALSE, quote = FALSE))
writeLines(c(body[1], comments, body[-1]), path)
print(ref)
