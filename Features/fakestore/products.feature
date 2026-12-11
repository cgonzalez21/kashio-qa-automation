@fakestore @products
Feature: FakeStoreAPI - Products
  As a quality team
  We want to validate the product endpoints
  So that the catalog responds with the expected contract

  @smoke @regression
  Scenario Outline: List products with limit <limit>
    When I request the product list with limit <limit>
    Then the response status code is 200
    And the response header "content-type" contains "application/json"
    And the response is a list with at least <minimum> items
    And every item in the list matches the "product" schema

    Examples:
      | limit | minimum |
      | 1     | 1       |
      | 5     | 5       |
      | 20    | 20      |

  @smoke @regression
  Scenario Outline: Get the existing product with id <id>
    When I request the product with id <id>
    Then the response status code is 200
    And the response header "content-type" contains "application/json"
    And the response matches the "product" schema
    And the response field "id" equals <id>

    Examples:
      | id |
      | 1  |
      | 10 |
      | 20 |

  # Actual API behavior: a non-existent id does not return 404,
  # it responds 200 with an empty body. Asserted as-is and documented in the README.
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
