"""Which reminder tone to suggest. MATH 359: propositional logic.

Let L = days late, T = earlier payments that came late, O = earlier payments on time.

    final    if  L ≥ 30  ∨  (T ≥ 2 ∧ L ≥ 14)
    firm     if  ¬final  ∧  L ≥ 8  ∧  ¬(O ≥ 2 ∧ T = 0)
    friendly otherwise

A customer with a good record gets the benefit of the doubt for longer.
"""


def suggest_tone(days_late: int, times_late: int, times_on_time: int) -> str:
    final = days_late >= 30 or (times_late >= 2 and days_late >= 14)
    good_record = times_on_time >= 2 and times_late == 0
    firm = not final and days_late >= 8 and not good_record
    return "final" if final else "firm" if firm else "friendly"
