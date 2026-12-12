@fakestore @products
Feature: FakeStoreAPI - Products
  As a quality team
  We want to validate every product endpoint
  So that the catalog honors its contract for reads and writes

  # FakeStoreAPI is a mock: writes are acknowledged but never persisted, and a
  # non-existent id answers 200 with an empty body instead of 404. Negative
  # scenarios assert that actual behavior, as documented in the README.

  @smoke @regression
  Scenario Outline: List products with limit <limit>
    When I request the list of products with limit <limit>
    Then the response status code is 200
    And the response header "content-type" contains "application/json"
    And the response is a list with exactly <limit> items
    And every item in the list matches the "product" schema

    Examples:
      | limit |
      | 1     |
      | 5     |
      | 20    |

  @regression
  Scenario Outline: List products sorted in <order> order
    When I request the list of products with limit <limit> sorted in <order> order
    Then the response status code is 200
    And the response is a list with exactly <limit> items
    And the list is sorted by "id" in <order> order

    Examples:
      | limit | order |
      | 5     | asc   |
      | 5     | desc  |

  @smoke @regression
  Scenario Outline: Get the existing product with id <id>
    When I request the product with id <id>
    Then the response status code is 200
    And the response header "content-type" contains "application/json"
    And the response matches the "product" schema
    And the response field "id" equals "<id>"

    Examples:
      | id |
      | 1  |
      | 10 |
      | 20 |

  @regression @negative
  Scenario Outline: Get the non-existent product with id <id>
    When I request the product with id <id>
    Then the response status code is 200
    And the response body is empty

    Examples:
      | id    |
      | 0     |
      | 21    |
      | 99999 |

  @regression
  Scenario Outline: List the product categories including "<category>"
    When I request the product categories
    Then the response status code is 200
    And the response is a list with at least 1 item
    And the response list includes "<category>"

    Examples:
      | category         |
      | electronics      |
      | jewelery         |
      | men's clothing   |
      | women's clothing |

  @regression
  Scenario Outline: List the products in the category "<category>"
    When I request the products in the category "<category>"
    Then the response status code is 200
    And the response is a list with at least 1 item
    And every item in the list matches the "product" schema
    And every item in the list has the field "category" equal to "<category>"

    Examples:
      | category       |
      | electronics    |
      | jewelery       |
      | men's clothing |

  @regression @negative
  Scenario Outline: List the products in the unknown category "<category>"
    When I request the products in the category "<category>"
    Then the response status code is 200
    And the response is a list with exactly 0 items

    Examples:
      | category |
      | unknown  |
      | 12345    |

  @smoke @regression @write
  Scenario Outline: Create the product "<title>"
    When I create a product with:
      | title       | <title>       |
      | price       | <price>       |
      | description | <description> |
      | category    | <category>    |
      | image       | <image>       |
    Then the response status code is 201
    And the response header "content-type" contains "application/json"
    And the response matches the "product" schema
    And the response field "id" is a positive integer
    And the response reflects the sent payload
    And I store the response field "id" as "createdProductId"
    # The created id is reused, and the API confirms it did not persist the product.
    When I request the product with the stored id "createdProductId"
    Then the response status code is 200
    And the response body is empty

    Examples:
      | title           | price  | description              | category    | image                         |
      | Wireless Mouse  | 25.99  | Ergonomic wireless mouse | electronics | https://example.com/mouse.png |
      | Silver Necklace | 149    | Sterling silver necklace | jewelery    | https://example.com/neck.png  |
      | Free Sample     | 0      | Promotional sample item  | electronics | https://example.com/free.png  |

  @regression @negative @write
  Scenario Outline: Create a product with the invalid body <body>
    When I create a product with the raw body '<body>'
    Then the response status code is <status>
    And the response body contains the text '<expectedText>'

    Examples:
      | body       | status | expectedText |
      | {"title":  | 400    | Bad Request  |
      | not-json   | 400    | Bad Request  |
      # Known limitation: an empty object is accepted because the API validates no fields.
      | {}         | 201    | "id"         |

  @smoke @regression @write
  Scenario Outline: Replace the product with id <id>
    When I replace the product with id <id> with:
      | title       | <title>       |
      | price       | <price>       |
      | description | <description> |
      | category    | <category>    |
      | image       | <image>       |
    Then the response status code is 200
    And the response matches the "product" schema
    And the response field "id" equals "<id>"
    And the response reflects the sent payload

    Examples:
      | id | title            | price | description       | category    | image                        |
      | 1  | Updated Backpack | 99.5  | Updated backpack  | electronics | https://example.com/bag.png  |
      | 20 | Updated T-Shirt  | 12    | Updated cotton T  | jewelery    | https://example.com/tee.png  |

  @regression @write
  Scenario Outline: Partially update the <field> of the product with id <id>
    When I partially update the product with id <id> with:
      | <field> | <value> |
    Then the response status code is 200
    And the response field "id" equals "<id>"
    And the response field "<field>" equals "<value>"
    And the response reflects the sent payload

    Examples:
      | id | field | value         |
      | 1  | title | Patched Title |
      | 7  | price | 19.75         |

  @regression @negative @write
  Scenario Outline: Update a product with the invalid id <id>
    When I replace the product with id <id> with:
      | title | <title> |
    Then the response status code is <status>
    And the response body contains the text '<expectedText>'

    Examples:
      # A non-existent numeric id is echoed back with 200; only a non-numeric id is rejected.
      | id    | title   | status | expectedText         |
      | 99999 | Ghost   | 200    | "id":99999           |
      | abc   | Invalid | 400    | something went wrong |

  @smoke @regression @write
  Scenario Outline: Delete the product with id <id>
    When I delete the product with id <id>
    Then the response status code is 200
    And the response matches the "product" schema
    And the response field "id" equals "<id>"
    # The deleted product is still returned afterwards: the API does not persist deletions.
    When I request the product with id <id>
    Then the response status code is 200
    And the response field "id" equals "<id>"

    Examples:
      | id |
      | 1  |
      | 15 |

  @regression @negative @write
  Scenario Outline: Delete a product with the invalid id <id>
    When I delete the product with id <id>
    Then the response status code is <status>
    And the response body <bodyExpectation>

    Examples:
      | id    | status | bodyExpectation                                    |
      | 99999 | 200    | is empty                                           |
      | abc   | 400    | contains the text "product id should be provided"  |
