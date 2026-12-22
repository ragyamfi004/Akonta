from akonta.core import round_money, cedis


def test_round_money_rounds_halves_up():
    assert round_money(2.345) == 2.35
    assert round_money(2.344) == 2.34


def test_cedis_format():
    assert cedis(6200) == "GH₵6,200.00"
