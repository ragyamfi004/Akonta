from pytest import approx, raises

from akonta.finance.interest import simple_interest


def test_simple_interest_first_lesson_example():
    # MATH 363 Lesson 1 check: P = 5,000, r = 8%, t = 3 gives I = 1,200 and A = 6,200
    r = simple_interest(principal=5_000, annual_rate=0.08, years=3)
    assert r.answer == approx(6200.00, abs=0.005)
    assert r.stats["Interest earned"] == approx(1200.00, abs=0.005)


def test_simple_interest_worked_example():
    # MATH 363 Lesson 1 worked example: GH₵2,000 at 10% for 4 years gives I = 800, A = 2,800
    r = simple_interest(principal=2_000, annual_rate=0.10, years=4)
    assert r.answer == approx(2800.00, abs=0.005)
    assert r.stats["Interest earned"] == approx(800.00, abs=0.005)


def test_simple_interest_shows_working():
    r = simple_interest(principal=5_000, annual_rate=0.08, years=3)
    assert len(r.steps) >= 1
    assert r.label == "Amount after 3 years"


def test_simple_interest_rejects_negative_amount():
    with raises(ValueError, match="principal must be more than 0"):
        simple_interest(principal=-500, annual_rate=0.08, years=3)
