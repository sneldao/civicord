"""Marker-bounded verbatim quotes for the Kenya 2027 capture pass."""

from civicord.kenya_capture import verbatim_quote

TEXT = (
    "Welcome to the site. Kenya Kwanza Manifesto 2022. Shaking up Kenya "
    "through Bottom Up Economy - Kazi ni kazi. Discover More"
)


def test_quote_returns_verbatim_substring_between_markers() -> None:
    quote = verbatim_quote(TEXT, "Kenya Kwanza Manifesto 2022.", "Kazi ni kazi.")
    assert quote == (
        "Kenya Kwanza Manifesto 2022. Shaking up Kenya through Bottom Up Economy - Kazi ni kazi."
    )


def test_quote_normalises_whitespace_only() -> None:
    text = "Manifesto  2022.\n\nShaking   up\tKazi ni kazi."
    quote = verbatim_quote(text, "Manifesto 2022.", "Kazi ni kazi.")
    assert quote == "Manifesto 2022. Shaking up Kazi ni kazi."


def test_quote_missing_marker_returns_none() -> None:
    assert verbatim_quote(TEXT, "not on the page", "Kazi ni kazi.") is None
    assert verbatim_quote(TEXT, "Kenya Kwanza Manifesto 2022.", "not on the page") is None


def test_quote_repeated_marker_uses_first_match() -> None:
    text = "Start A middle Start B end C end D"
    assert verbatim_quote(text, "Start", "end") == "Start A middle Start B end"


def test_quote_out_of_order_markers_returns_none() -> None:
    text = "Kazi ni kazi. Kenya Kwanza Manifesto 2022."
    assert verbatim_quote(text, "Kenya Kwanza Manifesto 2022.", "Kazi ni kazi.") is None
